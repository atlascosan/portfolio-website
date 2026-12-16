import { useLocale } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { chordCell, createGame, remainingMines, revealCell, toggleFlag } from '../lib/minesweeper'
import { sound } from '../lib/sound'
import './minesweeper.css'

function MineIcon() {
  return <svg className="ms-mine" viewBox="0 0 20 20" aria-hidden="true"><path d="M9 0h2v4l2 1 3-3 2 2-3 3 1 2h4v2h-4l-1 2 3 3-2 2-3-3-2 1v4H9v-4l-2-1-3 3-2-2 3-3-1-2H0V9h4l1-2-3-3 2-2 3 3 2-1z" fill="currentColor"/><circle cx="10" cy="10" r="5" fill="currentColor"/><path d="M7 6h3v3H7z" fill="#fff"/></svg>
}

function FlagIcon() {
  return <svg className="ms-flag" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v11M5 16h10M7 14h6" stroke="#171717" strokeWidth="2"/><path d="M9 2 3 6l6 3z" fill="#f20a0a"/></svg>
}

type Mood = 'smile' | 'surprised' | 'lost' | 'won'

/** The classic yellow face, drawn rather than borrowed from the system emoji font. */
function Face({ mood }: { mood: Mood }) {
  return <svg className="ms-face-art" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8.5" fill="#ffe100" stroke="#1a1a1a" strokeWidth="1" />
    {mood === 'lost' && <path d="M5.5 6.5l3 3m0-3l-3 3M11.5 6.5l3 3m0-3l-3 3" stroke="#1a1a1a" strokeWidth="1.1" />}
    {mood === 'won' && <path d="M3.6 7.2h12.8M4.6 7.2h4.2v2.2a2.1 2.1 0 0 1-4.2 0zM11.2 7.2h4.2v2.2a2.1 2.1 0 0 1-4.2 0z" fill="#1a1a1a" stroke="#1a1a1a" strokeWidth=".8" />}
    {(mood === 'smile' || mood === 'surprised') && <><rect x="6" y="6.5" width="2" height="2.4" fill="#1a1a1a" /><rect x="12" y="6.5" width="2" height="2.4" fill="#1a1a1a" /></>}
    {mood === 'surprised' && <circle cx="10" cy="13.4" r="1.9" fill="none" stroke="#1a1a1a" strokeWidth="1.1" />}
    {mood === 'lost' && <path d="M6.3 14.8c1.9-2.2 5.5-2.2 7.4 0" fill="none" stroke="#1a1a1a" strokeWidth="1.1" />}
    {(mood === 'smile' || mood === 'won') && <path d="M6.1 12.4c1.9 2.6 5.9 2.6 7.8 0" fill="none" stroke="#1a1a1a" strokeWidth="1.1" />}
  </svg>
}

function digitalNumber(value: number) {
  return value < 0 ? `-${String(Math.min(99, Math.abs(value))).padStart(2, '0')}` : String(Math.min(999, value)).padStart(3, '0')
}

const digitSegments: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg',
  '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g',
}
const segmentShapes: Record<string, string> = {
  a: '3,0 11,0 13,2 11,4 3,4 1,2',
  b: '12,3 14,5 14,9 12,11 10,9 10,5',
  c: '12,13 14,15 14,19 12,21 10,19 10,15',
  d: '3,20 11,20 13,22 11,24 3,24 1,22',
  e: '2,13 4,15 4,19 2,21 0,19 0,15',
  f: '2,3 4,5 4,9 2,11 0,9 0,5',
  g: '3,10 11,10 13,12 11,14 3,14 1,12',
}

function DigitalCounter({ value, label }: { value: number; label: string }) {
  return <output className="ms-digits" aria-label={label}>{[...digitalNumber(value)].map((digit, index) => <svg key={index} viewBox="0 0 14 24" aria-hidden="true">{Object.entries(segmentShapes).map(([segment, points]) => <polygon key={segment} points={points} fill={digitSegments[digit].includes(segment) ? '#ff2515' : '#3e0e08'} />)}</svg>)}</output>
}

export default function Minesweeper() {
  const { t } = useLocale();
  const [game, setGame] = useState(createGame)
  const [flagMode, setFlagMode] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [pressed, setPressed] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const startedAt = useRef<number | null>(null)
  const cellButtons = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    if (game.status === 'ready') return
    if (startedAt.current === null) startedAt.current = Date.now()
    const updateTime = () => setElapsed(Math.min(999, Math.floor((Date.now() - startedAt.current!) / 1000)))
    updateTime()
    if (game.status !== 'playing') return
    const timer = window.setInterval(updateTime, 1000)
    return () => window.clearInterval(timer)
  }, [game.status])

  useEffect(() => {
    if (game.status === 'won') sound.play('win')
    if (game.status === 'lost') sound.play('boom')
  }, [game.status])

  const restart = () => {
    startedAt.current = null
    setElapsed(0)
    setPressed(false)
    setGame(createGame())
  }

  const activateCell = (index: number) => {
    sound.play(flagMode ? 'flag' : 'reveal')
    setGame((current) => {
      if (flagMode) return toggleFlag(current, index)
      return current.cells[index].revealed ? chordCell(current, index) : revealCell(current, index)
    })
  }

  const onCellKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const row = Math.floor(index / game.columns)
    const column = index % game.columns
    const moves: Record<string, number> = {
      ArrowUp: Math.max(0, row - 1) * game.columns + column,
      ArrowDown: Math.min(game.rows - 1, row + 1) * game.columns + column,
      ArrowLeft: row * game.columns + Math.max(0, column - 1),
      ArrowRight: row * game.columns + Math.min(game.columns - 1, column + 1),
      Home: row * game.columns,
      End: row * game.columns + game.columns - 1,
    }
    if (event.key in moves) {
      event.preventDefault()
      cellButtons.current[moves[event.key]]?.focus()
    } else if (event.key.toLowerCase() === 'f') {
      event.preventDefault()
      setGame((current) => toggleFlag(current, index))
    }
  }

  const statusText = game.status === 'won' ? t('You won in {count} seconds! All mines found.', { count: elapsed })
    : game.status === 'lost' ? t('A mine! Game over. Press the face to try again.')
      : game.status === 'ready' ? t('Beginner · 9 × 9 · 10 mines. Your first click is safe.')
        : flagMode ? t('Flag mode on. Select a hidden square to place or remove a flag.')
          : t('Find the safe squares. Flag mines around a number, then select it to reveal more.')
  const mood: Mood = game.status === 'won' ? 'won' : game.status === 'lost' ? 'lost' : pressed ? 'surprised' : 'smile'

  return (
    <div className="minesweeper-app">
      <div className="ms-menu"><button type="button" onClick={restart} title={t("Start a new game")}>{t("Game")}</button><button type="button" aria-expanded={showHelp} onClick={() => setShowHelp((visible) => !visible)}>{t("Help")}</button><span className="ms-level">{t("Beginner")}</span></div>
      <div className="ms-body">
        <div className="ms-game">
          <div className="ms-scorebar">
            <DigitalCounter value={remainingMines(game)} label={t('{count} mines remaining', { count: remainingMines(game) })} />
            <button className="ms-face" type="button" onClick={restart} aria-label={t("Start a new Minesweeper game")}><Face mood={mood} /></button>
            <DigitalCounter value={elapsed} label={t('{count} seconds elapsed', { count: elapsed })} />
          </div>
          <div className="ms-grid" role="group" aria-label={t("Minesweeper board, 9 rows and 9 columns")} onPointerLeave={() => setPressed(false)}>
            {game.cells.map((cell, index) => {
              const showMine = cell.mine && (cell.revealed || game.status === 'lost')
              const incorrectFlag = game.status === 'lost' && cell.flagged && !cell.mine
              const stateLabel = incorrectFlag ? t('Incorrect flag') : showMine ? t('Mine') : cell.flagged ? t('Flagged') : cell.revealed ? cell.adjacent ? t('{count} adjacent mines', { count: cell.adjacent }) : t('Empty') : t('Hidden')
              return <button
                key={index}
                ref={(element) => { cellButtons.current[index] = element }}
                type="button"
                className={`ms-cell ${cell.revealed || showMine ? 'ms-open' : ''} ${index === game.detonatedIndex ? 'ms-detonated' : ''} ms-number-${cell.adjacent}`}
                aria-label={t('Row {row}, column {column}: {state}', { row: Math.floor(index / game.columns) + 1, column: index % game.columns + 1, state: stateLabel })}
                aria-disabled={game.status === 'won' || game.status === 'lost'}
                onClick={() => activateCell(index)}
                onContextMenu={(event) => { event.preventDefault(); sound.play('flag'); setGame((current) => toggleFlag(current, index)) }}
                onKeyDown={(event) => onCellKeyDown(event, index)}
                onPointerDown={() => { if (game.status !== 'won' && game.status !== 'lost') setPressed(true) }}
                onPointerUp={() => setPressed(false)}
                onPointerCancel={() => setPressed(false)}
                onBlur={() => setPressed(false)}
              >
                {incorrectFlag ? <span className="ms-wrong"><MineIcon /><span>×</span></span> : cell.flagged ? <FlagIcon /> : showMine ? <MineIcon /> : cell.revealed && cell.adjacent > 0 ? cell.adjacent : null}
              </button>
            })}
          </div>
        </div>
        <button className={`ms-flag-toggle ${flagMode ? 'ms-flag-active' : ''}`} aria-pressed={flagMode} type="button" onClick={() => setFlagMode((active) => !active)}><FlagIcon /> {flagMode ? t("Flag mode: ON") : t("Flag mode: OFF")}</button>
        <p className="ms-instructions">{t("Click to reveal · Right-click or press F to flag")}<br />{t("Use arrow keys to move between squares.")}</p>
        {showHelp && <div className="ms-help">{t("Reveal every safe square to win. A number shows how many mines touch that square. Flag suspected mines. When a number has the correct number of flags around it, click the number to reveal its other neighbors. Use Flag mode on a touchscreen.")}</div>}
      </div>
      <div className="ms-status" role="status" aria-live="polite">{statusText}</div>
    </div>
  )
}
