const CE_DEFAULTS = { R1: 20000000, R2: 10000000, RL: 2250, RE: 1000, C1_UF: 10, C2_UF: 10 };
const CE_AMP = {
    VCC: 12, R1: CE_DEFAULTS.R1, R2: CE_DEFAULTS.R2, RL: CE_DEFAULTS.RL, RE: CE_DEFAULTS.RE,
    VBE: 0.7, VT: 0.026, VCE_SAT: 0.2, BETA: 100, FREQ: 50,
    C1_UF: CE_DEFAULTS.C1_UF, C2_UF: CE_DEFAULTS.C2_UF
};
const CE_STEPS = { R1: 2000000, R2: 1000000, RL: 100, RE: 100, C1_UF: 1, C2_UF: 1 };
const CE_LIMITS = {
    R1: [2000000, 120000000], R2: [2000000, 60000000], RL: [220, 10000], RE: [100, 5000],
    C1_UF: [1, 100], C2_UF: [1, 100]
};
// C1's coupling corner is referenced to a fixed "typical loading"
// resistance rather than the real (mega-ohm) R1||R2, so that C1's
// effect stays clearly visible/teachable even with the very large
// bias resistors this circuit uses - documented simplification.
const CE_C1_REF_R = 2000;

function amplifierBias(c, ceBypassOn) {
    const VB = c.VCC * c.R2 / (c.R1 + c.R2);
    const VE = VB - c.VBE;
    const IE = Math.max(1e-9, VE / c.RE);  // Amps
    const IC = IE;
    const re = c.VT / IE;                  // dynamic emitter resistance, ohms
    // A real transistor saturates/cuts off instead of going past the rails
    const VC_raw = c.VCC - IC * c.RL;
    const VC_dc = Math.max(c.VCE_SAT, Math.min(c.VCC, VC_raw));
    const VCE = VC_dc - VE;

    // --- Frequency-dependent AC behavior of C1 (coupling) and C2 (bypass) ---
    const f = c.FREQ;
    // C1: single-pole high-pass response referenced to CE_C1_REF_R
    const fc1 = 1 / (2 * Math.PI * CE_C1_REF_R * (c.C1_UF * 1e-6));
    const ratio1 = f / fc1;
    const attC1 = ratio1 / Math.sqrt(1 + ratio1 * ratio1);
    // C2: RE in parallel with the cap's reactance - magnitude of the
    // combination smoothly goes from RE (cap open, low f) to ~0
    // (cap shorts RE, high f), exactly like a real bypass cap.
    const fc2 = 1 / (2 * Math.PI * c.RE * (c.C2_UF * 1e-6));
    const ratio2 = f / fc2;
    const Re_ac = c.RE / Math.sqrt(1 + ratio2 * ratio2);

    const Av = ceBypassOn ? -(c.RL / (re + Re_ac)) : -(c.RL / (re + c.RE));
    return { VB, VE, IE, IC, re, Av, VC_dc, VCE, attC1 };
}

/** Instantaneous, physically-clamped collector voltage for a given Vin(t).
 *  If C1 is off, the AC signal never reaches the Base at all; if C1 is
 *  on but small relative to the operating frequency, it's attenuated. */
function amplifierCollector(vinInstant, bias, ceC1On) {
    const effectiveVin = ceC1On ? vinInstant * bias.attC1 : 0;
    const raw = bias.VC_dc + bias.Av * effectiveVin;
    return Math.max(CE_AMP.VCE_SAT, Math.min(CE_AMP.VCC, raw));
}

