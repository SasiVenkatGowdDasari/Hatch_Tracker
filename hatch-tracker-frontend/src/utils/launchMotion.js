export const clamp01 = n => Math.min(1, Math.max(0, n));
const smooth = n => { n = clamp01(n); return n * n * (3 - 2 * n); };
const mix = (a,b,t) => a + (b-a)*t;

// A cubic curve lifts the particle cloud toward the upper-right first,
// then carries it across the top edge to the real header logo.
export function launchParticle(p, progress, start, target, viewport) {
    const t = clamp01(progress);
    const collapse = smooth(t / .28);
    const flight = smooth((t - .18) / .82);
    const s = 1-flight;
    const cx = s*s*s*start.x + 3*s*s*flight*viewport.width*.94
        + 3*s*flight*flight*viewport.width*.74 + flight*flight*flight*target.x;
    const cy = s*s*s*start.y + 3*s*s*flight*start.y*.42
        + 3*s*flight*flight*Math.max(8,target.y*.15) + flight*flight*flight*target.y;
    const spread = mix(start.size, start.size*.26, collapse);
    const scale = mix(spread, target.size, flight);
    const swirl = Math.sin(flight*Math.PI)*(1-flight)*start.size*.24;
    const angle = p.angle + flight*3.2;
    return {
        x: cx + p.x*scale + Math.cos(angle)*swirl,
        y: cy + p.y*scale + Math.sin(angle)*swirl,
        size: mix(start.size/32*.96, 1.5, collapse)*(1-flight*.55),
        alpha: 1-smooth((t-.82)/.18),
    };
}
