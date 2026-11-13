import { describe, expect, it } from 'vitest';
import { activeWindow, clampBounds, constrainDrag, projectFromHash, windowReducer } from '../src/lib/windows';

const viewport = {width: 1280, height: 762};
describe('desktop window behavior', () => {
  it('reopening an application restores and focuses it without duplicates', () => {
    let state = windowReducer([], {type: 'open', id: 'mail', viewport});
    state = windowReducer(state, {type: 'minimize', id: 'mail'});
    state = windowReducer(state, {type: 'open', id: 'projects', viewport});
    state = windowReducer(state, {type: 'open', id: 'mail', viewport});
    expect(state.map(w => w.id)).toEqual(['projects', 'mail']);
    expect(state[1].minimized).toBe(false);
  });
  it('preserves geometry across maximize and restore', () => {
    let state = windowReducer([], {type: 'open', id: 'projects', viewport});
    const original = {...state[0]};
    state = windowReducer(state, {type: 'maximize', id: 'projects', viewport});
    expect(state[0].width).toBe(1280);
    state = windowReducer(state, {type: 'maximize', id: 'projects', viewport});
    expect(state[0]).toMatchObject({x: original.x, y: original.y, width: original.width, height: original.height, maximized: false});
  });
  it('reclamps windows after a mobile viewport change', () => {
    const state = windowReducer(windowReducer([], {type: 'open', id: 'projects', viewport}), {type: 'viewport', viewport: {width: 390, height: 740}});
    expect(state[0].x + state[0].width).toBeLessThanOrEqual(390);
    expect(state[0].y + state[0].height).toBeLessThanOrEqual(740);
    expect(state[0].x).toBeGreaterThanOrEqual(0);
  });
  it('keeps minimum size within the actual available viewport', () => {
    expect(clampBounds({x: -99, y: 999, width: 100, height: 100}, {width: 280, height: 190})).toEqual({x: 0, y: 0, width: 280, height: 190});
  });
  it('validates project deep links against actual project ids', () => {
    expect(projectFromHash('#projects/ai-dba')).toBe('project:ai-dba');
    expect(projectFromHash('#projects/unknown')).toBe(null);
    expect(projectFromHash('#projects/%3Cscript%3E')).toBe(null);
  });
});

describe('window manager additions', () => {
  it('lets a dragged window hang off screen but keeps its title bar reachable', () => {
    const view = { width: 1000, height: 700 };
    expect(constrainDrag({ x: -5000, y: -50, width: 600, height: 400 }, view)).toMatchObject({ x: 72 - 600, y: 0 });
    expect(constrainDrag({ x: 5000, y: 5000, width: 600, height: 400 }, view)).toMatchObject({ x: 1000 - 72, y: 700 - 30, width: 600, height: 400 });
  });
  it('applies the looser rule to moves and the strict one to resizes', () => {
    let state = windowReducer([], { type: 'open', id: 'projects', viewport });
    const { width, height } = state[0];
    state = windowReducer(state, { type: 'move', id: 'projects', bounds: { x: -200, y: 40, width, height }, viewport });
    expect(state[0].x).toBe(-200);
    state = windowReducer(state, { type: 'bounds', id: 'projects', bounds: { x: -200, y: 40, width, height }, viewport });
    expect(state[0].x).toBe(0);
  });
  it('reports the topmost visible window and survives minimise-all and reset', () => {
    let state = windowReducer([], { type: 'open', id: 'mail', viewport });
    state = windowReducer(state, { type: 'open', id: 'projects', viewport });
    expect(activeWindow(state)?.id).toBe('projects');
    state = windowReducer(state, { type: 'minimize', id: 'projects' });
    expect(activeWindow(state)?.id).toBe('mail');
    state = windowReducer(state, { type: 'minimize-all' });
    expect(activeWindow(state)).toBeUndefined();
    expect(windowReducer(state, { type: 'reset' })).toEqual([]);
  });
  it('returns the same state when focusing the window already on top', () => {
    const state = windowReducer([], { type: 'open', id: 'mail', viewport });
    expect(windowReducer(state, { type: 'focus', id: 'mail' })).toBe(state);
  });
});
