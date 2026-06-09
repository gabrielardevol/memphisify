// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { memphisify, DEFAULTS, type MemphisifyState } from './index';

/** Create an attached element with a forced layout size and optional data attrs. */
function makeEl(
    width = 100,
    height = 100,
    attrs: Record<string, string> = {},
): HTMLDivElement {
    const el = document.createElement('div');
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.body.appendChild(el);
    // jsdom does no layout, so clientWidth/Height are always 0 — force them.
    Object.defineProperty(el, 'clientWidth', { value: width, configurable: true });
    Object.defineProperty(el, 'clientHeight', { value: height, configurable: true });
    return el;
}

/** Decode the SVG painted into the element's background-image. */
function decodeSVG(el: HTMLElement): string {
    const url = el.style.backgroundImage;
    const m = url.match(/data:image\/svg\+xml,([^"]*)/);
    return m ? decodeURIComponent(m[1]) : '';
}

const polygonCount = (svg: string) => (svg.match(/<polygon/g) ?? []).length;

beforeEach(() => {
    document.body.replaceChildren();
});

describe('DEFAULTS', () => {
    it('defines a value for every state property', () => {
        const keys: (keyof MemphisifyState)[] = ['colors', 'background', 'density', 'size', 'overlap'];
        for (const k of keys) expect(DEFAULTS[k]).toBeDefined();
        expect(DEFAULTS.colors.length).toBeGreaterThan(0);
        expect(typeof DEFAULTS.overlap).toBe('boolean');
    });
});

describe('rendering', () => {
    it('paints an SVG data-URI into background-image, not child elements', () => {
        const el = makeEl();
        memphisify(el);
        expect(el.children.length).toBe(0);
        expect(el.style.backgroundImage).toContain('data:image/svg+xml');
        expect(decodeSVG(el)).toContain('<svg');
    });

    it('count follows density × area / 10,000 by default', () => {
        const el = makeEl(100, 100); // area 10,000 → 9 × 1 = 9 polygons
        memphisify(el);
        expect(polygonCount(decodeSVG(el))).toBe(9);
    });

    it('scales the shape count with the element area', () => {
        const el = makeEl(200, 100); // area 20,000 → 9 × 2 = 18 polygons
        memphisify(el);
        expect(polygonCount(decodeSVG(el))).toBe(18);
    });

    it('re-renders cleanly, replacing the prior background', () => {
        const el = makeEl();
        memphisify(el);
        memphisify(el);
        expect(polygonCount(decodeSVG(el))).toBe(9);
    });

    it('does nothing when the element has no size', () => {
        const el = makeEl(0, 0);
        memphisify(el);
        expect(el.style.backgroundImage).toBe('');
    });
});

describe('reading state from data attributes', () => {
    it('respects data-density', () => {
        const el = makeEl(100, 100, { 'data-density': '20' });
        memphisify(el);
        expect(polygonCount(decodeSVG(el))).toBe(20);
    });

    it('falls back to the default when an attribute is absent or invalid', () => {
        const el = makeEl(100, 100, { 'data-density': 'not-a-number' });
        memphisify(el);
        expect(polygonCount(decodeSVG(el))).toBe(DEFAULTS.density);
    });

    it('parses data-colors and uses only the supplied palette', () => {
        const el = makeEl(100, 100, { 'data-colors': '#000000, #ffffff' });
        memphisify(el);
        const fills = [...decodeSVG(el).matchAll(/fill="([^"]+)"/g)].map((m) => m[1].toLowerCase());
        for (const f of fills) expect(['#000000', '#ffffff']).toContain(f);
    });

    it('paints a background rect, and omits it when transparent', () => {
        const solid = makeEl(100, 100, { 'data-background': '#123456' });
        memphisify(solid);
        expect(decodeSVG(solid)).toContain('<rect');
        expect(decodeSVG(solid)).toContain('#123456');

        const clear = makeEl(100, 100, { 'data-background': 'transparent' });
        memphisify(clear);
        expect(decodeSVG(clear)).not.toContain('<rect');
    });
});

describe('overrides', () => {
    it('take precedence over data attributes', () => {
        const el = makeEl(100, 100, { 'data-density': '2' });
        memphisify(el, { density: 30 });
        expect(polygonCount(decodeSVG(el))).toBe(30);
    });
});

describe('overlap', () => {
    it('caps the count when shapes cannot be packed without overlapping', () => {
        const el = makeEl(50, 50, { 'data-density': '60', 'data-size': '40', 'data-overlap': 'false' });
        memphisify(el);
        const requested = Math.round((60 * 50 * 50) / 10_000); // 15
        const got = polygonCount(decodeSVG(el));
        expect(got).toBeLessThan(requested);
        expect(got).toBeGreaterThan(0);
    });

    it('places the full requested count when overlap is allowed', () => {
        const el = makeEl(50, 50, { 'data-density': '60', 'data-size': '40', 'data-overlap': 'true' });
        memphisify(el);
        expect(polygonCount(decodeSVG(el))).toBe(15);
    });
});
