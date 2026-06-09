/**
 * memphisify — scatter Memphis-style confetti triangles into an HTML element.
 *
 * State is read from the element's `data-*` attributes, each with a default:
 *
 *   <div data-memphisify
 *        data-colors="#FF3B6B,#FFC23B,#3BD4FF"
 *        data-background="#15131C"
 *        data-density="9"
 *        data-size="8"
 *        data-overlap="true"></div>
 */

export interface MemphisifyState {
    /** Hex colors picked at random per shape. */
    colors: string[];
    /** Color painted behind the shapes ("transparent" to skip). */
    background: string;
    /** Shapes per 10,000 px² of the element's area. */
    density: number;
    /** Footprint of each shape, in pixels. */
    size: number;
    /** Allow shapes to overlap. When false, keeps them at least one footprint apart. */
    overlap: boolean;
}

/** Default value for each state property. */
export const DEFAULTS: MemphisifyState = {
    colors: ['#FF3B6B', '#FFC23B', '#3BD4FF', '#7B5CFF', '#33D685'],
    background: '#15131C',
    density: 9,
    size: 8,
    overlap: true,
};

/** px² that `density` is measured against (a 100×100 tile). */
const AREA_UNIT = 10_000;
/** Smallest interior angle (deg) — stops triangles collapsing to slivers. */
const MIN_ANGLE = 22;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(arr: T[]): T => arr[(Math.random() * arr.length) | 0];

type Point = [number, number];

/** Read state from an element's data attributes, falling back to DEFAULTS. */
function readState(el: HTMLElement): MemphisifyState {
    const colors = (el.dataset.colors ?? '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
    const num = (v: string | undefined, fallback: number) =>
        v != null && v !== '' && Number.isFinite(+v) ? +v : fallback;

    return {
        colors: colors.length ? colors : DEFAULTS.colors,
        background: el.dataset.background || DEFAULTS.background,
        density: num(el.dataset.density, DEFAULTS.density),
        size: num(el.dataset.size, DEFAULTS.size),
        overlap: el.dataset.overlap != null ? el.dataset.overlap !== 'false' : DEFAULTS.overlap,
    };
}

/** Three vertices (0–100 space) of a triangle with no angle below MIN_ANGLE. */
function trianglePoints(): [Point, Point, Point] {
    const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const angle = (opp: number, s1: number, s2: number) =>
        (Math.acos(Math.max(-1, Math.min(1, (s1 * s1 + s2 * s2 - opp * opp) / (2 * s1 * s2)))) * 180) /
        Math.PI;

    for (let tries = 0; tries < 60; tries++) {
        const p: [Point, Point, Point] = [
            [rand(0, 100), rand(0, 100)],
            [rand(0, 100), rand(0, 100)],
            [rand(0, 100), rand(0, 100)],
        ];
        const a = dist(p[1], p[2]);
        const b = dist(p[0], p[2]);
        const c = dist(p[0], p[1]);
        if (a < 1 || b < 1 || c < 1) continue;
        const A = angle(a, b, c);
        const B = angle(b, a, c);
        if (A >= MIN_ANGLE && B >= MIN_ANGLE && 180 - A - B >= MIN_ANGLE) return p;
    }
    return [
        [50, 0],
        [100, 100],
        [0, 100],
    ];
}

/** Pick `count` centers in a w×h box, optionally keeping them `size` apart. */
function positions(w: number, h: number, size: number, count: number, overlap: boolean): Point[] {
    const pts: Point[] = [];
    if (overlap) {
        for (let i = 0; i < count; i++) pts.push([Math.random() * w, Math.random() * h]);
        return pts;
    }
    // Rejection sample: reject any center closer than `size` to an existing one.
    const min2 = Math.max(1, size) ** 2;
    for (let tries = 0; pts.length < count && tries < count * 20; tries++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        if (pts.every(([px, py]) => (px - x) ** 2 + (py - y) ** 2 >= min2)) pts.push([x, y]);
    }
    return pts;
}

/** Build an SVG document (as a string) of the scattered triangles. */
function buildSVG(w: number, h: number, state: MemphisifyState): string {
    const colors = state.colors.length ? state.colors : DEFAULTS.colors;
    const count = Math.max(1, Math.round((state.density * w * h) / AREA_UNIT));

    let shapes = '';
    for (const [cx, cy] of positions(w, h, state.size, count, state.overlap)) {
        const s = state.size;
        // Map the 0–100 triangle into an s×s box centered on (cx, cy).
        const pts = trianglePoints()
            .map((p) => `${(cx - s / 2 + (p[0] / 100) * s).toFixed(2)},${(cy - s / 2 + (p[1] / 100) * s).toFixed(2)}`)
            .join(' ');
        shapes +=
            `<polygon points="${pts}" fill="${pick(colors)}" opacity="${rand(0.85, 1).toFixed(2)}"` +
            ` transform="rotate(${rand(0, 360).toFixed(1)} ${cx.toFixed(2)} ${cy.toFixed(2)})"/>`;
    }

    const bg =
        state.background === 'transparent'
            ? ''
            : `<rect width="${w}" height="${h}" fill="${state.background}"/>`;

    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"` +
        ` viewBox="0 0 ${w} ${h}">${bg}${shapes}</svg>`
    );
}

/**
 * Scatter confetti triangles across `el` as its CSS `background-image`.
 * State is taken from the element's `data-*` attributes; pass `overrides`
 * to set properties from code.
 */
export function memphisify(el: HTMLElement, overrides: Partial<MemphisifyState> = {}): void {
    const state = { ...readState(el), ...overrides };

    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;

    const svg = buildSVG(w, h, state);
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

    el.style.backgroundImage = url;
    el.style.backgroundRepeat = 'no-repeat';
    el.style.backgroundPosition = 'center';
    el.style.backgroundSize = 'cover';
}

export default memphisify;
