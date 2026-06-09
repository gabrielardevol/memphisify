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
export declare const DEFAULTS: MemphisifyState;
/**
 * Scatter confetti triangles across `el` as its CSS `background-image`.
 * State is taken from the element's `data-*` attributes; pass `overrides`
 * to set properties from code.
 */
export declare function memphisify(el: HTMLElement, overrides?: Partial<MemphisifyState>): void;
export default memphisify;
