const DIODE_VT = 0.026;           // thermal voltage at room temp (V)
const DIODE_COMPLIANCE_A = 0.025; // 25mA display cap - a current-limited bench setup
const DIODE_DAMAGE_A = 0.1;       // 100mA theoretical (uncapped) current = destructive without a limiting resistor

const DIODE_MATERIALS = {
    SILICON: { label: 'Silicon', knee: 0.7, Is: 5e-14, n: 1, color: '#fb923c', breakdownV: -1.6 },
    GERMANIUM: { label: 'Germanium', knee: 0.3, Is: 2.4e-7, n: 1, color: '#38bdf8', breakdownV: -1.3 }
};
// Forward voltage at which the UNCAPPED theoretical current would hit
// DIODE_DAMAGE_A - i.e. the point past which a real diode (with no
// series resistor) would be destroyed. Computed from the equation
// itself, so it's physically grounded rather than a guess.
Object.values(DIODE_MATERIALS).forEach(m => {
    m.dangerV = m.n * DIODE_VT * Math.log(DIODE_DAMAGE_A / m.Is + 1);
});

function diodeCurrentAmps(V, mat) {
    const m = DIODE_MATERIALS[mat];
    let I = m.Is * (Math.exp(V / (m.n * DIODE_VT)) - 1);
    if (I > DIODE_COMPLIANCE_A) I = DIODE_COMPLIANCE_A;
    if (I < -m.Is) I = -m.Is; // reverse saturation floor (pre-breakdown)
    return I;
}

/** Reverse current including avalanche breakdown once V <= breakdownV */
function diodeReverseCurrentAmps(V, mat) {
    const m = DIODE_MATERIALS[mat];
    if (V >= 0) return diodeCurrentAmps(V, mat);
    if (V > m.breakdownV) return -m.Is; // tiny leakage only
    // Avalanche: current rises sharply past breakdown
    const over = m.breakdownV - V;
    return -Math.min(DIODE_COMPLIANCE_A, m.Is + over * over * 0.05);
}

