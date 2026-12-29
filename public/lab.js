// --- Custom Modal Functions (Replace alert and confirm) ---
/**
 * Shows a custom alert modal.
 * @param {string} message - The message to display.
 */
function showCustomAlert(message) {
    const modal = document.getElementById('custom-alert-modal');
    document.getElementById('modal-title').textContent = 'Attention';
    document.getElementById('modal-message').textContent = message;
    
    const actions = document.getElementById('modal-actions');
    actions.innerHTML = ''; // Clear old buttons
    
    const okButton = document.createElement('button');
    okButton.className = 'bg-primary-blue hover:bg-blue-700 text-white font-bold py-2 px-4 rounded transition duration-150';
    okButton.textContent = 'OK';
    okButton.onclick = () => modal.classList.add('hidden');
    actions.appendChild(okButton);

    modal.classList.remove('hidden');
}

/**
 * Shows a custom confirmation modal.
 * @param {string} message - The confirmation message.
 * @param {(confirmed: boolean) => void} callback - Function to call with the result.
 */
function showCustomConfirm(message, callback) {
    const modal = document.getElementById('custom-alert-modal');
    document.getElementById('modal-title').textContent = 'Confirm Action';
    document.getElementById('modal-message').textContent = message;
    
    const actions = document.getElementById('modal-actions');
    actions.innerHTML = '';

    const cancelButton = document.createElement('button');
    cancelButton.className = 'bg-gray-300 hover:bg-gray-400 text-gray-800 font-bold py-2 px-4 rounded transition duration-150';
    cancelButton.textContent = 'Cancel';
    cancelButton.onclick = () => { modal.classList.add('hidden'); callback(false); };
    actions.appendChild(cancelButton);

    const confirmButton = document.createElement('button');
    confirmButton.className = 'bg-warning-red hover:bg-red-600 text-white font-bold py-2 px-4 rounded transition duration-150';
    confirmButton.textContent = 'Confirm Delete';
    confirmButton.onclick = () => { modal.classList.add('hidden'); callback(true); };
    actions.appendChild(confirmButton);

    modal.classList.remove('hidden');
}

/**
 * Converts canvas-space coordinates (the same space comp.x/comp.y
 * and click x/y are in) to real page/screen coordinates, accounting
 * for the canvas's CSS scaling (it's drawn at a fixed width/height
 * but displayed at w-full, so the two don't usually match 1:1).
 */
function canvasPointToScreen(x, y) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / canvas.width;
    const scaleY = rect.height / canvas.height;
    return { x: rect.left + x * scaleX, y: rect.top + y * scaleY };
}

/**
 * A small Yes/No confirmation popup anchored right beside a specific
 * point on screen (a component or wire), instead of the generic
 * centered modal - used for delete confirmations so the message
 * appears next to the thing being deleted.
 */
function showInlineConfirm(screenX, screenY, message, callback) {
    const existing = document.getElementById('inline-confirm-popup');
    if (existing) existing.remove();

    const popup = document.createElement('div');
    popup.id = 'inline-confirm-popup';
    popup.className = 'bg-white rounded-xl p-3';
    popup.style.cssText = `
        position: fixed;
        z-index: 200;
        width: 220px;
        box-shadow: var(--app-shadow-md, 0 6px 18px rgba(0,0,0,0.18));
        border: 1px solid var(--app-border, #e2e8f0);
        border-radius: 12px;
        background: var(--app-surface, #fff);
    `;
    popup.innerHTML = `
        <p class="text-xs text-slate-700 mb-2"></p>
        <div class="flex justify-end gap-2">
            <button id="inline-confirm-cancel" class="text-xs px-2 py-1 rounded bg-gray-200 hover:bg-gray-300 text-gray-700">Cancel</button>
            <button id="inline-confirm-yes" class="text-xs px-2 py-1 rounded bg-warning-red hover:bg-red-600 text-white font-bold">Delete</button>
        </div>
    `;
    popup.querySelector('p').textContent = message;
    document.body.appendChild(popup);

    // Position it beside the point, clamped to stay on-screen
    const popupW = 220, popupH = popup.offsetHeight || 80;
    let left = screenX + 16;
    let top = screenY - popupH / 2;
    if (left + popupW > window.innerWidth - 8) left = screenX - popupW - 16;
    if (top < 8) top = 8;
    if (top + popupH > window.innerHeight - 8) top = window.innerHeight - popupH - 8;
    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;

    const cleanup = (result) => { popup.remove(); document.removeEventListener('mousedown', outsideClick, true); callback(result); };
    const outsideClick = (e) => { if (!popup.contains(e.target)) cleanup(false); };

    document.getElementById('inline-confirm-yes').onclick = () => cleanup(true);
    document.getElementById('inline-confirm-cancel').onclick = () => cleanup(false);
    setTimeout(() => document.addEventListener('mousedown', outsideClick, true), 0);
}

// --- Experiment Definitions & Global State ---

const EXPERIMENTS = {
    EXP_1_THEORY: {
        name: "1. Study of Active & Passive Components",
        goal: "Explore the theory of Resistors, Capacitors, and Semiconductors in the study window.",
        steps: []
    },
    MEASUREMENTS: {
        name: "2. Measurements: CRO, Function Generator & Digital Multimeter",
        goal: "Use the Function Generator + CRO to observe an AC waveform, and the Digital Multimeter to measure DC voltage and resistance.",
        steps: [
            { text: "Place a resistor on the canvas with no power source connected.", check: s => s.components.some(c => c.type === 'Resistor'), expect: { kind: 'place', type: 'Resistor' } },
            { text: "Place a multimeter on the canvas.", check: s => s.components.some(c => c.type === 'Multimeter'), expect: { kind: 'place', type: 'Multimeter' } },
            { text: "Wire one meter probe to each end of the resistor.", check: s => s.components.some(meter => {
                if (meter.type !== 'Multimeter' || meter.nets[0] === meter.nets[1]) return false;
                return s.components.some(resistor => resistor.type === 'Resistor' &&
                    meter.nets.every(net => resistor.nets.includes(net)));
            }), expect: { kind: 'wire' } },
            { text: "Select the multimeter, choose Ohmmeter mode, and save.", check: s => s.components.some(c => c.type === 'Multimeter' && c.mode === 'Ω'), expect: { kind: 'mode' } },
            { text: "Click EXECUTE ANALYSIS for resistance. To measure voltage next, switch to Voltmeter and connect the battery across the resistor.", check: s => s.hasRun, expect: { kind: 'run' } }
        ]
    },
    DIODE_VI: {
        name: "3. V-I Characteristics of PN Junction Diode",
        goal: "Choose Silicon or Germanium, sweep the bias voltage, and observe the depletion region and the exponential I-V curve.",
        steps: []
    },
    RECTIFIER: {
        name: "4. Rectifier Circuits: Bridge Rectifier DC Power Supply",
        goal: "Flip the input polarity and watch the diode pairs switch, but the current through the load never reverses. Then blow a diode to see a conduction loop break.",
        steps: []
    },
    CE_AMPLIFIER: {
        name: "5. Common Emitter (CE) BJT Amplifier & Gain Calculation",
        goal: "Toggle the emitter bypass capacitor and drag the input amplitude to see the gain, 180° phase inversion, and clipping in real time.",
        steps: []
    },
    OPAMP: {
        name: "6. Op-Amp Linear Applications (Inverting/Non-Inverting)",
        goal: "Compare inverting and non-inverting gain and see how output clipping changes the waveform.",
        steps: []
    },
    LOGIC_GATES: {
        name: "7. Logic Gates & Half/Full Adder Truth Tables",
        goal: "Build a gate or adder and verify its truth table. Power each chip through pin 14 (VCC) and pin 7 (Ground).",
        steps: [
            { text: "Click the IC button and select a 74LS logic chip to place.", check: s => s.components.some(c => c.type === 'IC'), expect: { kind: 'place', type: 'IC' } },
            { text: "Place a Digital Input component and wire it to an IC input pin.", check: s => s.components.some(c => c.type === 'DigitalInput'), expect: { kind: 'place', type: 'DigitalInput' } },
            { text: "Place a Digital Output component and wire it to the IC output pin.", check: s => s.components.some(c => c.type === 'DigitalOutput'), expect: { kind: 'place', type: 'DigitalOutput' } },
            { text: "Wire the components together (at least 2 wires).", check: s => s.wireCount >= 2, expect: { kind: 'wire' } },
            { text: "Toggle the Digital Inputs, then click 'EXECUTE ANALYSIS' to check the truth table.", check: s => s.hasRun, expect: { kind: 'run' } }
        ]
    },
    // --- Bonus practice circuits (kept from the original sandbox) ---
    OHMS_LAW: {
        name: "Bonus Practice: DC Analysis - Ohm's Law (Series Circuit)",
        goal: "Construct a closed series circuit using a 9V Battery and a single 220Ω Resistor.",
        steps: [
            { text: "Click the Battery button to place a 9V Battery on the canvas.", check: s => s.components.some(c => c.type === 'Battery'), expect: { kind: 'place', type: 'Battery' } },
            { text: "Click the Resistor button to place a 220Ω Resistor on the canvas.", check: s => s.components.some(c => c.type === 'Resistor'), expect: { kind: 'place', type: 'Resistor' } },
            { text: "Click the Battery's terminal, then one end of the Resistor, to wire them.", check: s => { const b = s.components.find(c => c.type === 'Battery'); const r = s.components.find(c => c.type === 'Resistor'); return !!(b && r && (b.node0Connected || b.node1Connected) && (r.node0Connected || r.node1Connected)); }, expect: { kind: 'wire' } },
            { text: "Wire the Resistor's other end back to the Battery to close the loop.", check: s => { const b = s.components.find(c => c.type === 'Battery'); const r = s.components.find(c => c.type === 'Resistor'); return !!(b && r && b.node0Connected && b.node1Connected && r.node0Connected && r.node1Connected); }, expect: { kind: 'wire' } },
            { text: "Click 'EXECUTE ANALYSIS' to run the simulation and check the current.", check: s => s.hasRun, expect: { kind: 'run' } }
        ]
    },
    MOSFET_SWITCH: {
        name: "Bonus Practice: MOSFET Switching Circuit",
        goal: "Use a Resistor and an LED in series with the MOSFET's Drain and Source. Connect Gate to VCC.",
        steps: [
            { text: "Place a MOSFET component on the canvas.", check: s => s.components.some(c => c.type === 'MOSFET'), expect: { kind: 'place', type: 'MOSFET' } },
            { text: "Place a Resistor to wire in series with an LED.", check: s => s.components.some(c => c.type === 'Resistor'), expect: { kind: 'place', type: 'Resistor' } },
            { text: "Place an LED to wire after the Resistor.", check: s => s.components.some(c => c.type === 'LED'), expect: { kind: 'place', type: 'LED' } },
            { text: "Place a VCC Rail and a Ground reference.", check: s => s.components.some(c => c.type === 'VCC') && s.components.some(c => c.type === 'Ground'), expect: { kind: 'place', type: 'VCC' } },
            { text: "Wire VCC → Resistor → LED → MOSFET Drain, Source → Ground, Gate → VCC.", check: s => s.wireCount >= 4, expect: { kind: 'wire' } },
            { text: "Click 'EXECUTE ANALYSIS' to confirm the LED turns on.", check: s => s.hasRun, expect: { kind: 'run' } }
        ]
    },
    CS_AMPLIFIER: {
        name: "Bonus Practice: Common Source Amplifier (DC Bias)",
        goal: "Construct the DC biasing network for a Common Source amplifier.",
        steps: [
            { text: "Place a Battery/VCC source on the canvas.", check: s => s.components.some(c => c.type === 'Battery' || c.type === 'VCC'), expect: { kind: 'place', type: 'Battery' } },
            { text: "Place two Resistors to form the Gate voltage-divider.", check: s => s.components.filter(c => c.type === 'Resistor').length >= 2, expect: { kind: 'place', type: 'Resistor' } },
            { text: "Place the MOSFET for the amplifier stage.", check: s => s.components.some(c => c.type === 'MOSFET'), expect: { kind: 'place', type: 'MOSFET' } },
            { text: "Wire the divider, Drain resistor, and Source to Ground (at least 4 wires).", check: s => s.wireCount >= 4, expect: { kind: 'wire' } },
            { text: "Click 'EXECUTE ANALYSIS' to check the DC bias point.", check: s => s.hasRun, expect: { kind: 'run' } }
        ]
    },
    DIGITAL_LOGIC: {
        name: "Bonus Practice: Conceptual IC Testing",
        goal: "Place an IC Logic Chip, Digital Input, and Digital Output to test logic gates.",
        steps: [
            { text: "Click the IC button and select a 74LS logic chip to place.", check: s => s.components.some(c => c.type === 'IC'), expect: { kind: 'place', type: 'IC' } },
            { text: "Place a Digital Input component and wire it to an IC input pin.", check: s => s.components.some(c => c.type === 'DigitalInput'), expect: { kind: 'place', type: 'DigitalInput' } },
            { text: "Place a Digital Output component and wire it to the IC output pin.", check: s => s.components.some(c => c.type === 'DigitalOutput'), expect: { kind: 'place', type: 'DigitalOutput' } },
            { text: "Wire the components together (at least 2 wires).", check: s => s.wireCount >= 2, expect: { kind: 'wire' } },
            { text: "Toggle the Digital Inputs, then click 'EXECUTE ANALYSIS' to verify.", check: s => s.hasRun, expect: { kind: 'run' } }
        ]
    }
};

// Variable to track the current goal for the AI tutor
let currentExperimentKey = 'OHMS_LAW'; 
let currentGoalText = EXPERIMENTS.OHMS_LAW.goal;

async function requestAssistant({ userQuery, systemPrompt, generationConfig }) {
    try {
        const response = await fetch('/gemini', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: userQuery,
                systemPrompt,
                json: generationConfig?.responseMimeType === 'application/json'
            })
        });
        if (!response.ok) return 'API_ERROR';
        const { reply } = await response.json();
        return typeof reply === 'string' && reply.trim() ? reply : 'API_ERROR';
    } catch {
        return 'API_ERROR';
    }
}

// --- Circuit State Management ---
const GRID_SIZE = 50; // Size of the snap-to grid in pixels
let components = []; // Array holding all component objects (including wires)
let placingComponent = null; // Stores the component type definition when the user is in placing mode
let selectedComponent = null; // Stores the component object currently selected for editing/deletion
let connectingNode = null; // Stores the {id, node, x, y} of the first node clicked for a wire connection
let lastAction = "Application started."; // Tracks the last user interaction for AI context

// Digital State (NEW)
const NUM_DIGITAL_IO = 8; // Using 8 pins for digital I/O components
let digitalInputs = Array(NUM_DIGITAL_IO).fill(0); // 0 = LOW, 1 = HIGH
let digitalOutputs = Array(NUM_DIGITAL_IO).fill(null); // 0 = LOW, 1 = HIGH

// Global variable to hold the speech recognition object (FIXED: Added declaration)
let speechRecognition = null;

// MOSFET Models (for selection and simulation context)
const MOSFET_MODELS = [
    'IRF540N', 'IRFZ44N', 'IRF840', 'IRLZ44N', '2N7000', 
    'BS170', 'IRF9540', 'AO3400', 'BSS138', 'Si2302'
];

// IC Models (NEW) - Includes name and functional description for AI use
const IC_MODELS = {
    '74LS00': { name: 'Quad 2-Input NAND Gate', desc: 'Contains four independent NAND gates. Used as a basic building block for digital logic circuits.' },
    '74LS04': { name: 'Hex Inverter', desc: 'Contains six independent NOT gates. Used for signal inversion and logic buffering.' },
    '74LS08': { name: 'Quad 2-Input AND Gate', desc: 'Contains four independent AND gates. Output is high only if both inputs are high.' },
    '74LS32': { name: 'Quad 2-Input OR Gate', desc: 'Contains four independent OR gates. Output is high if either input (or both) is high.' },
    '74LS20': { name: 'Dual 4-Input NAND Gate', desc: 'Contains two independent NAND gates, each accepting four inputs. Useful for combining multiple logic signals.' },
    '74LS47': { name: 'BCD to 7-Segment Decoder/Driver', desc: 'Converts Binary-Coded Decimal (BCD) input into a signal to drive a common-anode 7-segment display.' },
    '74LS90': { name: 'Decade Counter (BCD Counter)', desc: 'A 4-bit ripple counter that counts from 0 to 9. Used for frequency division and digital displays.' },
    '74LS92': { name: 'Divide-by-12 Counter', desc: 'A 4-bit ripple counter that can be configured to divide by 2, 6, or 12. Used for custom frequency division.' },
    '74LS93': { name: '4-Bit Binary Counter', desc: 'A 4-bit ripple binary counter (counts 0 to 15). Used for general counting and frequency division.' },
    '74LS138': { name: '3-to-8 Line Decoder/Demultiplexer', desc: 'Decodes three binary inputs into eight unique active-low outputs. Used for routing data or selecting memory locations.' },
    '74LS139': { name: 'Dual 2-to-4 Line Decoder/Demultiplexer', desc: 'Contains two independent 2-to-4 line decoders. Useful for memory mapping and addressing.' },
    '74LS148': { name: '8-to-3 Line Priority Encoder', desc: 'Encodes 8 inputs into 3-bit binary output, giving priority to the highest-numbered input.' },
    '74LS157': { name: 'Quad 2-to-1 Data Selector/Multiplexer', desc: 'Selects one of two 4-bit data sources based on a single select line. Used for routing data.' },
    '74LS153': { name: 'Dual 4-to-1 Data Selector/Multiplexer', desc: 'Contains two independent 4-to-1 multiplexers. Used for selecting one of four data inputs.' },
    '74LS151': { name: '8-to-1 Data Selector/Multiplexer', desc: 'Selects one of eight data inputs based on a 3-bit select address. Essential for parallel-to-serial conversion.' },
    '74LS83': { name: '4-Bit Binary Full Adder', desc: 'Performs the addition of two 4-bit binary numbers, providing a sum and a carry-out bit.' },
    '74LS86': { name: 'Quad 2-Input XOR Gate', desc: 'Contains four independent Exclusive-OR gates. Used for comparison and controlled inversion.' },
    '74LS245': { name: 'Octal Bus Transceiver (3-State)', desc: 'Provides bidirectional communication between two 8-bit buses. Used for isolation and buffering.' },
    '74LS373': { name: 'Octal D-Type Transparent Latch', desc: 'An 8-bit latch used to temporarily store data. The outputs follow inputs when the enable signal is high.' },
    '74LS191': { name: 'Synchronous 4-Bit Up/Down Binary Counter', desc: 'A versatile counter that can increment or decrement synchronously. Used in sequential logic applications.' }
};


// Component Definitions (Schema for all component types)
const ComponentTypes = {
    Battery: { symbol: "+/-", value: 9, unit: 'V', color: '#104974', width: 80, height: 40, nodes: 2, editable: true, info: "A DC voltage source. It provides the energy (potential difference) to drive current through the circuit. The long line is positive (+), and the short line is negative (-)." },
    Resistor: { symbol: "R", value: 220, unit: 'Ω', color: '#374151', width: 80, height: 20, nodes: 2, editable: true, R_equiv: (v) => v, info: "A passive two-terminal component that limits or regulates the flow of electrical current by providing resistance. Governed by Ohm's Law (V=IR)." },
    Capacitor: { symbol: "C", value: 10, unit: 'μF', color: '#16A34A', width: 60, height: 40, nodes: 2, editable: true, R_equiv: (v) => Infinity, info: "A passive two-terminal component that stores electrical energy in an electric field. It blocks DC current and passes AC current (conceptually treated as an open circuit in DC analysis)." }, // Acts as open circuit in DC sim
    Inductor: { symbol: "L", value: 10, unit: 'mH', color: '#CA8A04', width: 80, height: 20, nodes: 2, editable: true, R_equiv: (v) => 0, info: "A passive two-terminal component that stores energy in a magnetic field when current flows. It opposes changes in current (conceptually treated as a short circuit in DC analysis)." }, // Acts as short circuit in DC sim
    LED: { symbol: "LED", value: 2, unit: 'Vf', color: '#DC2626', width: 40, height: 40, nodes: 2, editable: true, R_equiv: (v) => 10, info: "Light-Emitting Diode. It allows current flow in one direction and emits light when forward-biased. It has a fixed forward voltage drop (Vf) and requires current limiting." }, // 10 Ohm series equivalent for current limiting in simulation
    Diode: { symbol: "D", value: 0.7, unit: 'Vf', color: '#1E293B', width: 40, height: 20, nodes: 2, editable: true, R_equiv: (v) => 10, info: "A semiconductor device that allows current to flow in one direction." },
    Switch: { symbol: "SW", value: 1, unit: 'State', color: '#4B5563', width: 60, height: 20, nodes: 2, state: { state: 'open' }, editable: false, info: "An electromechanical component used to interrupt (open) or divert (close) an electric current path manually. Ideal switches have zero resistance when closed." }, 
    Multimeter: { symbol: "MM", value: 0, unit: 'Measure', color: '#1E40AF', width: 60, height: 60, nodes: 2, editable: false, isMeter: true, state: { mode: 'None', reading: 0 }, info: "A testing instrument used to measure voltage (Voltmeter, V), current (Ammeter, A), or resistance. Must be configured and connected correctly (series for A, parallel for V)." }, 
    MOSFET: { 
        symbol: "MOS", 
        value: 'IRF540N', 
        unit: 'Model', 
        color: '#1D4ED8', 
        width: 80, 
        height: 40, 
        nodes: 3, // 3-terminal: 0=Drain, 1=Source, 2=Gate
        editable: false, 
        R_equiv: (v) => 0.1, // Small resistance when ON 
        Vth: 3.5, // Threshold voltage for turn-on (simplified)
        state: { model: 'IRF540N', gateOn: false },
        info: "Metal-Oxide-Semiconductor Field-Effect Transistor. A voltage-controlled switch or amplifier. Current flow between Drain (D) and Source (S) is controlled by the voltage applied to the Gate (G) terminal."
    },
    IC: { 
        symbol: "IC", 
        value: '74LS00', 
        unit: 'Model', 
        color: '#7C3AED', 
        width: 120, 
        height: 80, 
        nodes: 14, // 14 pins total (7 on left, 7 on right)
        editable: false, 
        isIC: true,
        state: { model: '74LS00' },
        info: "Integrated Circuit (IC). A small chip containing multiple logic gates or specialized functions (e.g., counters, decoders)."
    },
    DigitalInput: {
        symbol: "DIN", value: 0, unit: 'Bits', color: '#059669', 
        width: 120, height: 40, nodes: NUM_DIGITAL_IO, // 8 input pins
        editable: false, isDigital: true,
        state: { inputs: digitalInputs },
        info: "A component block representing 8 digital inputs (0-7). The signal state (High/Low) is controlled using the dedicated Digital Interface panel."
    },
     DigitalOutput: {
        symbol: "DOUT", value: 0, unit: 'Bits', color: '#DC2626', 
        width: 120, height: 40, nodes: NUM_DIGITAL_IO, // 8 output pins
        editable: false, isDigital: true,
        state: { outputs: digitalOutputs },
        info: "A component block representing 8 digital outputs (0-7). It visually displays the High/Low signal state determined by the circuit connections and the AI's digital logic simulation."
    },
    VCC: { symbol: "VCC", value: 0, unit: 'V', color: '#881337', width: 40, height: 40, nodes: 1, editable: false, isRail: true, info: "The positive power supply rail (VCC). Used as a high potential connection point for components, especially in digital circuits to provide operating voltage." }, // 1 node: VCC connection point (for positive rail)
    Ground: { symbol: "GND", value: 0, unit: 'V', color: '#10B981', width: 40, height: 40, nodes: 1, editable: false, isRail: true, info: "The ground or common reference point for voltage in a circuit. It is generally considered 0V and provides the return path for current." }, // 1 node: Ground connection point (for reference)
    Wire: { symbol: "-", value: 0, unit: 'm', color: '#374151', width: 10, height: 10, nodes: 2, editable: false, info: "An ideal conductor used to connect two points (nodes) in a circuit, assuming zero resistance." }
};

// --- Canvas Setup ---
const canvas = document.getElementById('circuit-canvas');
const ctx = canvas.getContext('2d');
const canvasContainer = document.getElementById('canvas-container');

/** Resizes the canvas to fit the container and redraws the circuit. */
function resizeCanvas() {
    if (!canvasContainer.clientWidth) return;
    canvas.width = canvasContainer.clientWidth;
    canvas.height = Math.max(700, window.innerHeight * 0.85);
    drawCircuit();
}
window.addEventListener('resize', resizeCanvas);

// Initialization on window load
window.onload = () => {
     // Populate MOSFET model selector on load
    const mosfetSelector = document.getElementById('mosfet-model-select');
    MOSFET_MODELS.forEach(model => {
        const option = document.createElement('option');
        option.value = model;
        option.textContent = model;
        mosfetSelector.appendChild(option);
    });
    if (mosfetSelector.options.length > 0) mosfetSelector.value = MOSFET_MODELS[0];
    
    // Populate IC model selector on load
    const icSelector = document.getElementById('ic-model-select');
    Object.keys(IC_MODELS).forEach(model => {
        const option = document.createElement('option');
        option.value = model;
        option.textContent = model + ' (' + IC_MODELS[model].name + ')' + (CircuitSimulator.gateModels[model] ? '' : ' — reference only');
        icSelector.appendChild(option);
    });
    if (icSelector.options.length > 0) icSelector.value = Object.keys(IC_MODELS)[0];

    // Initialize Digital I/O UI (NEW)
    initializeDigitalIO();

    const requested = new URLSearchParams(location.search).get('experiment');
    if (Object.hasOwn(EXPERIMENTS, requested)) currentExperimentKey = requested;
    updateExperiment(currentExperimentKey);
    document.getElementById('experiment-select').value = currentExperimentKey;

    resizeCanvas();
};

/**
 * Function Generator + CRO (oscilloscope): a real, independent
 * instrument - not part of the DC netlist solver. It draws the
 * actual waveform live on a canvas based on the generator's
 * waveform/frequency/amplitude/time-div controls, exactly like a
 * real benchtop CRO would display what the generator produces.
 */
// Persisted across re-opens of the Measurements Lab so we never stack
// multiple animation loops on top of each other.
let croAnimId = null;
let croRunning = true;

// Cursor measurement state (shared globally so the Measure menu
// buttons in the HTML can control them directly)
let cursorMode = null;      // null | 'voltage' | 'time'
let cursorA = null;         // pixel position (y for voltage, x for time)
let cursorB = null;
let draggingCursor = null;  // 'A' | 'B' | null
let croRedraw = null;       // set to the live drawWave() so global functions can trigger a redraw

function toggleMeasureMenu() {
    const menu = document.getElementById('cro-measure-submenu');
    if (menu) menu.classList.toggle('hidden');
}

function activateCursorMode(mode) {
    const canvas = document.getElementById('cro-canvas');
    if (!canvas) return;
    cursorMode = mode;
    if (mode === 'voltage') {
        cursorA = canvas.height * 0.3;
        cursorB = canvas.height * 0.7;
    } else {
        cursorA = canvas.width * 0.3;
        cursorB = canvas.width * 0.7;
    }
    document.getElementById('cro-cursor-delete-bar').classList.remove('hidden');
    document.getElementById('cro-cursor-readout').classList.remove('hidden');
    document.querySelectorAll('.cro-measure-btn').forEach(b => b.classList.remove('active'));
    const activeBtn = [...document.querySelectorAll('.cro-measure-btn')].find(b => b.textContent.toLowerCase().includes(mode === 'voltage' ? 'voltage' : 'time'));
    if (activeBtn) activeBtn.classList.add('active');
    if (croRedraw) croRedraw();
}

function clearCursors() {
    cursorMode = null;
    cursorA = null;
    cursorB = null;
    draggingCursor = null;
    document.getElementById('cro-cursor-delete-bar').classList.add('hidden');
    document.getElementById('cro-cursor-readout').classList.add('hidden');
    document.querySelectorAll('.cro-measure-btn').forEach(b => b.classList.remove('active'));
    if (croRedraw) croRedraw();
}

/** Inverse of the voltage-to-pixel scaling used when drawing the trace */
function croPixelToVoltage(py, h) {
    return ((h / 2 - py) / ((h / 2) * 0.85)) * 10;
}

function initFunctionGeneratorCRO() {
    const waveformSel = document.getElementById('fg-waveform');
    const freqSlider = document.getElementById('fg-frequency');
    const ampSlider = document.getElementById('fg-amplitude');
    const timeDivSlider = document.getElementById('fg-timediv');
    const canvas = document.getElementById('cro-canvas');
    const runToggle = document.getElementById('cro-run-toggle');
    if (!waveformSel || !canvas) return; // Panel not present in this build state
    const ctx = canvas.getContext('2d');

    // Stop any previous loop before starting a fresh one
    if (croAnimId) cancelAnimationFrame(croAnimId);

    function drawGrid() {
        const w = canvas.width, h = canvas.height;
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.15)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += w / 10) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y <= h; y += h / 8) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    }

    function waveformValue(type, phase) {
        const t = phase % 1;
        switch (type) {
            case 'square': return t < 0.5 ? 1 : -1;
            case 'triangle': return t < 0.5 ? (4 * t - 1) : (3 - 4 * t);
            default: return Math.sin(2 * Math.PI * t); // sine
        }
    }

    // timeOffsetMs advances every animation frame while running, so the
    // trace visibly scrolls like a real live oscilloscope sweep.
    let timeOffsetMs = 0;
    let lastFrameTime = performance.now();

    function drawWave() {
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        drawGrid();

        const type = waveformSel.value;
        const freq = parseFloat(freqSlider.value);       // Hz
        const amp = parseFloat(ampSlider.value);         // V
        const timeDiv = parseFloat(timeDivSlider.value); // ms per division (10 divisions across)
        const totalTimeMs = timeDiv * 10;
        const periodMs = 1000 / freq;

        // Live readouts - always reflect the CURRENT slider values,
        // updating instantly the moment amplitude/frequency change.
        document.getElementById('fg-freq-label').textContent = freq.toFixed(0);
        document.getElementById('fg-amp-label').textContent = amp.toFixed(1);
        document.getElementById('fg-timediv-label').textContent = timeDiv.toFixed(2);
        document.getElementById('cro-vpp').textContent = `${(amp * 2).toFixed(1)} V`;
        document.getElementById('cro-freq').textContent = `${freq.toFixed(0)} Hz`;
        document.getElementById('cro-period').textContent = `${periodMs.toFixed(2)} ms`;

        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let px = 0; px <= w; px++) {
            const tMs = timeOffsetMs + (px / w) * totalTimeMs;
            const phase = tMs / periodMs;
            const v = waveformValue(type, phase) * amp;
            const py = h / 2 - (v / 10) * (h / 2) * 0.85; // scale so +/-10V roughly fits the screen
            if (px === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // "Live" badge so it's clear the trace is actually running
        ctx.fillStyle = croRunning ? '#4ade80' : '#f87171';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(croRunning ? '● LIVE' : '■ STOPPED', 10, 16);

        // --- Cursor measurement lines + reading table ---
        if (cursorMode === 'voltage' && cursorA !== null && cursorB !== null) {
            [ [cursorA, '#fbbf24'], [cursorB, '#38bdf8'] ].forEach(([yPos, color]) => {
                ctx.strokeStyle = color;
                ctx.setLineDash([6, 4]);
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(0, yPos); ctx.lineTo(w, yPos); ctx.stroke();
                ctx.setLineDash([]);
            });
            const voltA = croPixelToVoltage(cursorA, h);
            const voltB = croPixelToVoltage(cursorB, h);
            const dV = Math.abs(voltA - voltB);
            const labelEl = document.getElementById('cro-cursor-readout-label');
            if (labelEl) labelEl.textContent = 'Voltage Cursors (drag lines up/down) - ΔV = Amplitude between them';
            document.getElementById('cro-cursor-a-val').textContent = `${voltA.toFixed(2)} V`;
            document.getElementById('cro-cursor-b-val').textContent = `${voltB.toFixed(2)} V`;
            document.getElementById('cro-cursor-delta-val').textContent = `${dV.toFixed(2)} V`;
        } else if (cursorMode === 'time' && cursorA !== null && cursorB !== null) {
            [ [cursorA, '#fbbf24'], [cursorB, '#38bdf8'] ].forEach(([xPos, color]) => {
                ctx.strokeStyle = color;
                ctx.setLineDash([6, 4]);
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(xPos, 0); ctx.lineTo(xPos, h); ctx.stroke();
                ctx.setLineDash([]);
            });
            const tA = (cursorA / w) * totalTimeMs;
            const tB = (cursorB / w) * totalTimeMs;
            const dT = Math.abs(tB - tA);
            const measuredFreq = dT > 0 ? 1000 / dT : 0;
            const labelEl = document.getElementById('cro-cursor-readout-label');
            if (labelEl) labelEl.textContent = 'Time Cursors (drag lines left/right) - ΔT = Period, 1/ΔT = Frequency';
            document.getElementById('cro-cursor-a-val').textContent = `${tA.toFixed(3)} ms`;
            document.getElementById('cro-cursor-b-val').textContent = `${tB.toFixed(3)} ms`;
            document.getElementById('cro-cursor-delta-val').textContent = `${dT.toFixed(3)} ms (${measuredFreq.toFixed(1)} Hz)`;
        }
    }
    croRedraw = drawWave; // let the global Measure-menu functions trigger a redraw

    // Cursor dragging - bind only once even if this init runs again on re-open
    if (!canvas.dataset.cursorBound) {
        canvas.dataset.cursorBound = '1';
        const CURSOR_HIT_PX = 12;

        canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
            if (!cursorMode) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width, scaleY = canvas.height / rect.height;
            const mx = (e.clientX - rect.left) * scaleX;
            const my = (e.clientY - rect.top) * scaleY;
            if (cursorMode === 'voltage') {
                if (Math.abs(my - cursorA) < CURSOR_HIT_PX) draggingCursor = 'A';
                else if (Math.abs(my - cursorB) < CURSOR_HIT_PX) draggingCursor = 'B';
            } else if (cursorMode === 'time') {
                if (Math.abs(mx - cursorA) < CURSOR_HIT_PX) draggingCursor = 'A';
                else if (Math.abs(mx - cursorB) < CURSOR_HIT_PX) draggingCursor = 'B';
            }
        });

        canvas.addEventListener('pointermove', (e) => {
    if (!e.isPrimary) return;
            if (!draggingCursor || !cursorMode) return;
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width, scaleY = canvas.height / rect.height;
            const mx = (e.clientX - rect.left) * scaleX;
            const my = (e.clientY - rect.top) * scaleY;
            if (cursorMode === 'voltage') {
                const val = Math.max(0, Math.min(canvas.height, my));
                if (draggingCursor === 'A') cursorA = val; else cursorB = val;
            } else {
                const val = Math.max(0, Math.min(canvas.width, mx));
                if (draggingCursor === 'A') cursorA = val; else cursorB = val;
            }
            if (croRedraw) croRedraw();
        });

        window.addEventListener('mouseup', () => { draggingCursor = null; });
    }

    function animationLoop(now) {
        const dt = now - lastFrameTime;
        lastFrameTime = now;
        if (croRunning) {
            timeOffsetMs += dt; // real elapsed time -> a genuinely live, scrolling sweep
            drawWave();
        }
        croAnimId = requestAnimationFrame(animationLoop);
    }

    [waveformSel, freqSlider, ampSlider, timeDivSlider].forEach(el => {
        // Redraw the instant a control changes, even while paused, so
        // "live reading" behavior holds whether running or stopped.
        el.addEventListener('input', drawWave);
    });

    if (runToggle) {
        runToggle.onclick = () => {
            croRunning = !croRunning;
            runToggle.textContent = croRunning ? '⏸ STOP' : '▶ RUN';
            runToggle.classList.toggle('cro-run-active', croRunning);
            lastFrameTime = performance.now();
            drawWave();
        };
        runToggle.textContent = croRunning ? '⏸ STOP' : '▶ RUN';
        runToggle.classList.toggle('cro-run-active', croRunning);
    }

    drawWave();
    lastFrameTime = performance.now();
    croAnimId = requestAnimationFrame(animationLoop);
}


/**
 * Helper function to calculate the absolute canvas coordinates of a component's node,
 * accounting for rotation.
 */
function getNodeAbsCoords(comp, nodeId) {
    // CRITICAL FIX: Guard against undefined component or missing definition
    if (!comp || !comp.type) return { x: 0, y: 0 }; 
    const def = ComponentTypes[comp.type];
    if (!def || !def.width || !def.height) return { x: comp.x || 0, y: comp.y || 0 }; // Fallback to component center
    
    const halfW = def.width / 2;
    const halfH = def.height / 2;
    const compRot = comp.rotation || 0;
    let x_orig = 0; // X position relative to component center (before rotation)
    let y_orig = 0; // Y position relative to component center (before rotation)

    // 1. Calculate Un-rotated Node Position
    if (def.nodes === 2) {
        x_orig = (nodeId === 0 ? -halfW : halfW);
    } else if (def.nodes === 1) {
        y_orig = halfH;
    } else if (def.nodes === 3 && comp.type === 'MOSFET') {
        if (nodeId === 0) x_orig = -halfW; // Drain (Left)
        if (nodeId === 1) x_orig = halfW; // Source (Right)
        if (nodeId === 2) y_orig = -halfH - 10; // Gate (Top, Extended)
    } else if (def.isDigital && def.nodes === NUM_DIGITAL_IO) {
         // Digital I/O pins are always horizontal along the bottom edge
         const pinSpacing = def.width / (NUM_DIGITAL_IO + 1);
         y_orig = halfH; // Fixed to bottom edge
         x_orig = -halfW + pinSpacing * (nodeId + 1);
    } else if (comp.type === 'IC' && def.nodes === 14) {
         // IC Pins (7 left, 7 right)
         const pinIndex = nodeId;
         const pinHeight = halfH * 2 / 8;
         
         if (pinIndex >= 0 && pinIndex <= 6) { // Pins 1-7 (Left side) -> Node index 0-6
             x_orig = -halfW;
             y_orig = -halfH + pinHeight * (pinIndex + 1);
         } else if (pinIndex >= 7 && pinIndex <= 13) { // Pins 8-14 (Right side) -> Node index 7-13
             x_orig = halfW;
             y_orig = halfH - pinHeight * (pinIndex - 6);
         }
    }
    
    // --- Apply Rotation ---
    const rotationRad = compRot * Math.PI / 180;
    const cosA = Math.cos(rotationRad);
    const sinA = Math.sin(rotationRad);
    
    // Rotated coordinates relative to the component center (comp.x, comp.y)
    const x_rot = x_orig * cosA - y_orig * sinA;
    const y_rot = x_orig * sinA + y_orig * cosA;

    // Absolute coordinates on the canvas
    return { x: comp.x + x_rot, y: comp.y + y_rot };
}


// --- Drawing Functions (Updated for Rotation) ---
/** Draws the background grid on the canvas for visual alignment. */
function drawGrid() {
    ctx.strokeStyle = '#cdd5e8';
    ctx.lineWidth = 0.5;
    for (let x = GRID_SIZE; x < canvas.width; x += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = GRID_SIZE; y < canvas.height; y += GRID_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

/** Snaps raw coordinates to the nearest grid coordinates for component placement. */
function getGridCoords(x, y) {
    return {
        x: Math.round(x / GRID_SIZE) * GRID_SIZE,
        y: Math.round(y / GRID_SIZE) * GRID_SIZE
    };
}

/** Draws a single component on the canvas based on its type, state, and rotation. */
function drawComponent(comp) {
    // CRITICAL FIX: Guard against undefined component
    if (!comp || !comp.type) return; 
    const def = ComponentTypes[comp.type];
    if (!def) return; 
    
    const halfW = def.width / 2;
    const halfH = def.height / 2;
    const compRot = comp.rotation || 0;
    const componentLength = 50; 
    const rotationRad = compRot * Math.PI / 180;

    ctx.save();
    ctx.translate(comp.x, comp.y);
    
    // Apply Rotation to the visual symbol
    ctx.rotate(rotationRad); 
    

    // 1. Draw Component Body/Symbol (Rotated Context)
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;

    if (comp.type === 'Resistor') {
        // Real-world style: tan/beige body with color bands + leads
        const bodyW = componentLength * 0.62;
        const bodyH = 15;

        // Leads
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(-bodyW / 2, 0);
        ctx.moveTo(bodyW / 2, 0);
        ctx.lineTo(halfW, 0);
        ctx.stroke();

        // Body (rounded rect, tan)
        ctx.fillStyle = '#e8c496';
        ctx.strokeStyle = '#a9865a';
        ctx.lineWidth = 1.5;
        const r = 6;
        ctx.beginPath();
        ctx.moveTo(-bodyW / 2 + r, -bodyH / 2);
        ctx.lineTo(bodyW / 2 - r, -bodyH / 2);
        ctx.arcTo(bodyW / 2, -bodyH / 2, bodyW / 2, -bodyH / 2 + r, r);
        ctx.lineTo(bodyW / 2, bodyH / 2 - r);
        ctx.arcTo(bodyW / 2, bodyH / 2, bodyW / 2 - r, bodyH / 2, r);
        ctx.lineTo(-bodyW / 2 + r, bodyH / 2);
        ctx.arcTo(-bodyW / 2, bodyH / 2, -bodyW / 2, bodyH / 2 - r, r);
        ctx.lineTo(-bodyW / 2, -bodyH / 2 + r);
        ctx.arcTo(-bodyW / 2, -bodyH / 2, -bodyW / 2 + r, -bodyH / 2, r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Color bands (visual only - derived from value for a bit of realism)
        const bandColors = ['#8B4513', '#000000', '#DC2626', '#D4AF37']; // brown, black, red, gold (tolerance)
        const bandXs = [-bodyW * 0.28, -bodyW * 0.10, bodyW * 0.10, bodyW * 0.32];
        bandXs.forEach((bx, i) => {
            ctx.fillStyle = bandColors[i];
            ctx.fillRect(bx - 1.5, -bodyH / 2, 3, bodyH);
        });

    } else if (comp.type === 'Battery') {
        // Real-world style: small cell casing behind the +/- bars
        const bar_width = 25;
        const caseW = componentLength * 0.5;
        const caseH = 18;

        ctx.fillStyle = '#dbeafe';
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(-caseW / 2, -caseH / 2, caseW, caseH, 4) : ctx.rect(-caseW / 2, -caseH / 2, caseW, caseH);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1d4ed8';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(comp.value + 'V', 0, 0);

        // Positive terminal (Node 1 - Right side)
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(componentLength / 2, -bar_width / 2);
        ctx.lineTo(componentLength / 2, bar_width / 2);
        ctx.stroke();

        // Negative terminal (Node 0 - Left side)
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-componentLength / 2, -bar_width / 4);
        ctx.lineTo(-componentLength / 2, bar_width / 4);
        ctx.stroke();

        // Connecting leads
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(-componentLength / 2, 0);
        ctx.moveTo(componentLength / 2, 0);
        ctx.lineTo(halfW, 0);
        ctx.stroke();

    } else if (comp.type === 'Inductor') {
        // Inductor: Coil symbol
        ctx.beginPath();
        const coil_radius = 5;
        const num_loops = 5;
        const loop_length = componentLength / num_loops;

        ctx.moveTo(-halfW, 0);
        ctx.lineTo(-componentLength / 2, 0);
        
        for (let i = 0; i <= num_loops; i++) {
            const x = -componentLength / 2 + i * loop_length;
            const y_offset = i % 2 === 0 ? coil_radius : -coil_radius;
            ctx.arc(x, 0, coil_radius, Math.PI + (i % 2) * Math.PI, (i % 2) * Math.PI, i % 2 === 0);
        }
        
        ctx.lineTo(componentLength / 2, 0);
        ctx.lineTo(halfW, 0);
        ctx.stroke();

    } else if (comp.type === 'Capacitor') {
        // Real-world style: small ceramic disc body + leads
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(-11, 0);
        ctx.moveTo(11, 0);
        ctx.lineTo(halfW, 0);
        ctx.stroke();

        ctx.fillStyle = '#60a5fa';
        ctx.strokeStyle = '#1e40af';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, halfH * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else if (comp.type === 'LED') {
        // LED: Circle/Bulb shape with arrows
        ctx.fillStyle = comp.state.state === 'on' ? '#FBBF24' : def.color; 
        ctx.beginPath();
        ctx.arc(0, 0, halfH, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Draw light rays if on (simulating light emission)
        if (comp.state.state === 'on') {
            ctx.strokeStyle = '#FBBF24';
            ctx.lineWidth = 1;
            for (let i = 0; i < 6; i++) {
                const angle = i * Math.PI / 3;
                ctx.beginPath();
                ctx.moveTo(halfH * Math.cos(angle), halfH * Math.sin(angle));
                ctx.lineTo((halfH + 10) * Math.cos(angle), (halfH + 10) * Math.sin(angle));
                ctx.stroke();
            }
        }
    } else if (comp.type === 'Diode') {
        ctx.beginPath();
        ctx.moveTo(-halfW, 0);
        ctx.lineTo(-10, 0); // left lead
        
        // Triangle
        ctx.moveTo(-10, -10);
        ctx.lineTo(-10, 10);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fillStyle = '#1E293B';
        ctx.fill();
        
        // Cathode Line
        ctx.beginPath();
        ctx.moveTo(10, -12);
        ctx.lineTo(10, 12);
        ctx.lineWidth = 3;
        ctx.stroke();

        // right lead
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(halfW, 0);
        ctx.stroke();
    } else if (comp.type === 'Switch') {
         // Switch: Simple open/closed bar symbol (as before)
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 4;
        
        const pivotX = -halfW;
        const pivotY = 0;
        
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2); // Draw Node 0 (pivot point)
        ctx.fill();
        ctx.stroke();

        // Draw the movable lever based on state
        if (comp.state.state === 'open') {
            ctx.beginPath();
            ctx.moveTo(pivotX, pivotY);
            ctx.lineTo(pivotX + 30, pivotX + 20); // Open: points up-right 
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.moveTo(pivotX, pivotY);
            ctx.lineTo(pivotX + def.width, pivotY); // Closed: straight to node 1
            ctx.stroke();
        }
    } else if (comp.type === 'Multimeter') {
         // Multimeter: Box symbol (as before)
        ctx.fillStyle = def.color;
        ctx.fillRect(-halfW, -halfH, def.width, def.height);
        ctx.strokeRect(-halfW, -halfH, def.width, def.height);

        // Internal display
        ctx.fillStyle = '#111827'; 
        ctx.fillRect(-halfW + 5, -halfH + 5, def.width - 10, def.height - 10);
    } else if (comp.type === 'MOSFET') {
        // MOSFET: Simplified N-MOS symbol
        const channelX = 0;

        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        
        // 1. Draw Channel (Vertical bar) - Drain/Source connection points
        ctx.beginPath();
        ctx.moveTo(channelX, -halfH + 5);
        ctx.lineTo(channelX, halfH - 5);
        ctx.stroke();

        // 2. Draw Gate (Horizontal bar) - Node 2 connection point
        const gateX = channelX - 10;
        ctx.beginPath();
        ctx.moveTo(gateX, -halfH + 5);
        ctx.lineTo(gateX, halfH - 5);
        ctx.stroke();

        // 3. Draw Gate lead (connecting to Node 2)
        ctx.beginPath();
        ctx.moveTo(gateX, -halfH);
        ctx.lineTo(gateX, -halfH - 10); // Extends up to Gate node
        ctx.stroke();
        
        // 4. Draw Drain/Source connection lines (connecting nodes 0 & 1 to channel)
        ctx.beginPath();
        ctx.moveTo(-halfW, 0); // Node 0 lead
        ctx.lineTo(channelX, 0); // Connects to channel center
        ctx.moveTo(channelX, 0); // Node 1 lead
        ctx.lineTo(halfW, 0); // Connects to Node 1
        ctx.stroke();

        // 5. Fill state color in the central channel area for visual feedback
        ctx.fillStyle = comp.state.gateOn ? '#93C5FD' : '#FFFFFF';
        ctx.fillRect(channelX - 1, -halfH + 5, 2, halfH * 2 - 10);

    } else if (comp.type === 'IC') {
        // Real-world style: black DIP chip body with pin legs + notch
        ctx.fillStyle = '#1f2937';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-halfW, -halfH, def.width, def.height);
        ctx.strokeRect(-halfW, -halfH, def.width, def.height);

        // Pin legs along top and bottom edges
        ctx.fillStyle = '#c0c0c0';
        const legCount = 4;
        for (let i = 0; i < legCount; i++) {
            const lx = -halfW + (def.width / (legCount + 1)) * (i + 1);
            ctx.fillRect(lx - 1.5, -halfH - 5, 3, 5);
            ctx.fillRect(lx - 1.5, halfH, 3, 5);
        }

        // Pin-1 notch (top-left corner dot, standard DIP convention)
        ctx.beginPath();
        ctx.arc(-halfW + 6, -halfH, 5, Math.PI, 0, false);
        ctx.fillStyle = '#1f2937';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-halfW + 6, -halfH + 6, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = '#9ca3af';
        ctx.fill();

    } else if (comp.type === 'DigitalInput' || comp.type === 'DigitalOutput') {
        // Digital I/O: Simple Rectangular Interface
        ctx.fillStyle = def.color;
        ctx.fillRect(-halfW, -halfH, def.width, def.height);
        ctx.strokeRect(-halfW, -halfH, def.width, def.height);

    } else if (comp.type === 'VCC') {
        // VCC Rail Symbol (Triangle/Arrow up, centered)
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.moveTo(0, halfH); 
        ctx.lineTo(-halfW, halfH); 
        ctx.lineTo(0, -halfH); 
        ctx.lineTo(halfW, halfH); 
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (comp.type === 'Ground') {
        // Ground Symbol (three horizontal lines of decreasing width)
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 3;

        // Vertical line connecting to the node
        ctx.beginPath();
        ctx.moveTo(0, -halfH); 
        ctx.lineTo(0, 0); 
        ctx.stroke();

        // Horizontal lines
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-15, 5);
        ctx.lineTo(15, 5);
        ctx.stroke();

        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, 10);
        ctx.lineTo(10, 10);
        ctx.stroke();

        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-5, 15);
        ctx.lineTo(5, 15);
        ctx.stroke();
    }


    // --- End Component Symbol Drawing ---


    // 2. Draw Value/State Text and Terminal Labels
    // REVERSE ROTATION: This context change ensures that text and labels are always drawn horizontally 
    // relative to the screen, even if the symbol is rotated.
    
    ctx.rotate(-rotationRad); 
    
    ctx.font = '12px Inter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let text = `${comp.value}${def.unit}`;

    // --- Label Positioning relies on getNodeAbsCoords to find rotated anchor point ---
    
    // General Component Text (Resistor, Inductor, Capacitor values)
    if (comp.type === 'Resistor' || comp.type === 'Inductor' || comp.type === 'Capacitor') {
        ctx.fillStyle = 'black';
        ctx.fillText(text, 0, -20);
        text = ''; 
    }
    
    if (comp.type === 'Battery') {
        ctx.fillStyle = 'black';
        ctx.fillText(text, 0, -25);
        text = '';
        ctx.font = '16px Inter';
        ctx.fillText('+', def.width / 2 + 5, 0); 
        ctx.fillText('-', -def.width / 2 - 5, 0);
    }
    
    // Multimeter Display Text
    if (comp.type === 'Multimeter') {
        ctx.fillStyle = '#10B981'; 
        const modeText = comp.state.mode === 'V' ? 'V' : (comp.state.mode === 'A' ? 'A' : 'MM');
        const readingText = comp.state.reading !== undefined && comp.state.reading !== '--' ? (comp.state.reading === Infinity ? 'OL' : comp.state.reading.toFixed(3)) : '--';
        const unitText = comp.state.mode === 'V' ? 'V' : (comp.state.mode === 'A' ? 'A' : '');
        
        ctx.fillText(modeText, 0, -15);
        ctx.font = '14px Inter';
        ctx.fillText(readingText + unitText, 0, 10);
        text = ''; 
    }
    
    // LED Status Text
    if (comp.type === 'LED') {
        ctx.fillStyle = 'black';
        ctx.fillText(comp.value + def.unit, 0, -25);
        ctx.font = '10px Inter';
        ctx.fillText(comp.state.state === 'on' ? 'ON' : 'OFF', 0, 0);
        text = '';
    }

    // Switch Status Text
    if (comp.type === 'Switch') {
        ctx.fillStyle = 'black';
        ctx.font = '10px Inter';
        ctx.fillText(comp.state.state === 'open' ? 'OPEN' : 'CLOSED', 0, -halfH - 10);
        text = '';
    }

    // VCC/GND Labels (Main)
    if (comp.type === 'VCC') {
        ctx.fillStyle = '#104974';
        ctx.fillText('VCC', 0, -25);
        text = '';
    }
    if (comp.type === 'Ground') {
        ctx.fillStyle = '#104974'; 
        ctx.fillText('GND', 0, -25);
        text = '';
    }
    
    // IC Label
    if (comp.type === 'IC') {
        ctx.fillStyle = 'white'; 
        ctx.font = '14px Inter bold';
        ctx.fillText(comp.value, 0, -5);
        ctx.font = '10px Inter';
        ctx.fillText(IC_MODELS[comp.value]?.name || 'Logic Chip', 0, 15);
        
        // Draw pin number labels
        ctx.fillStyle = 'white';
        for(let i=0; i<def.nodes; i++) {
             const pinNum = (i >= 7) ? (14 - (i - 7)) : (i + 1); // Maps Node 0->Pin 1, Node 6->Pin 7, Node 7->Pin 14, Node 13->Pin 8
             const nodeAbs = getNodeAbsCoords({ x: 0, y: 0, rotation: compRot, type: comp.type }, i);
             
             ctx.font = '8px Inter';
             let offsetX = (i >= 7) ? 8 : -8; // Right pins offset right, left pins offset left
             let offsetY = 0;

             if (i >= 7) { // Right side pins (8-14)
                 ctx.textAlign = 'left';
                 // Map pin number to node index 7-13
                 const nodeIndex = 14 - pinNum;
                 
             } else { // Left side pins (1-7)
                 ctx.textAlign = 'right';
             }
             
             ctx.fillText(pinNum, nodeAbs.x - comp.x + offsetX, nodeAbs.y - comp.y + offsetY);
        }
        text = '';
    }
    
    // Digital I/O Labels 
    if (comp.type === 'DigitalInput' || comp.type === 'DigitalOutput') {
         ctx.fillStyle = 'white'; 
         ctx.font = '14px Inter bold';
         ctx.fillText(comp.type === 'DigitalInput' ? 'INPUTS' : 'OUTPUTS', 0, -10); 
         ctx.font = '10px Inter';
         ctx.fillText('(Control Pins 0-7)', 0, 10); 
         
         // Draw pin number labels
         ctx.fillStyle = 'white';
         for(let i=0; i<def.nodes; i++) {
            const nodeAbs = getNodeAbsCoords({ x: 0, y: 0, rotation: compRot, type: comp.type }, i);
            
            ctx.font = '8px Inter bold';
            ctx.textAlign = 'center';
            // Position label slightly above the pin, compensating for rotation
            ctx.fillText(i, nodeAbs.x - comp.x, nodeAbs.y - comp.y - 10);
         }
         
         text = '';
    }

    // MOSFET Terminal Labels (D, S, G) - FIXED FOR ROTATION READABILITY
    if (comp.type === 'MOSFET') {
        ctx.fillStyle = '#104974'; 
        ctx.font = '12px Inter bold';
        
        // Calculate rotated node positions relative to the component center (0,0)
        const gNode = getNodeAbsCoords({ x: 0, y: 0, rotation: compRot, type: comp.type}, 2);
        const dNode = getNodeAbsCoords({ x: 0, y: 0, rotation: compRot, type: comp.type}, 0);
        const sNode = getNodeAbsCoords({ x: 0, y: 0, rotation: compRot, type: comp.type}, 1);

        // Draw Labels at Node Positions + Fixed Screen Offsets
        
        // D label (Node 0 - Drain)
        ctx.textAlign = 'right';
        ctx.fillText('D', dNode.x - comp.x - 5, dNode.y - comp.y - 5); 

        // S label (Node 1 - Source)
        ctx.textAlign = 'left'; 
        ctx.fillText('S', sNode.x - comp.x + 5, sNode.y - comp.y + 5); 

        // G label (Node 2 - Gate)
        ctx.textAlign = 'center';
        ctx.fillText('G', gNode.x - comp.x, gNode.y - comp.y - 15); // Fixed vertical offset (upwards)
        
        
        ctx.font = '10px Inter';
        ctx.fillText(comp.state.model, 0, 20);
        ctx.fillText(comp.state.gateOn ? 'ON' : 'OFF', 0, -5);
        text = '';
    }

    if (text) ctx.fillText(text, 0, 0);
    
    // RE-APPLY ROTATION: Needed to draw nodes and highlights correctly relative to the symbol's rotation
    ctx.rotate(rotationRad); 


    // 3. Highlight the currently selected component (draws in the rotated context)
    if (selectedComponent && selectedComponent.id === comp.id) {
        ctx.strokeStyle = '#FBBF24'; // Yellow border for selection
        ctx.lineWidth = 4;
        if (comp.type === 'LED' || comp.type === 'Multimeter' || comp.type === 'IC' || comp.type === 'DigitalInput' || comp.type === 'DigitalOutput') {
            ctx.strokeRect(-halfW, -halfH, def.width, def.height);
        }
    }


    // 4. Draw Connection Nodes (Input/Output Points) - Draws in the rotated context
    let nodes = [];
    if (def.nodes === 2) { nodes = [{ id: 0 }, { id: 1 }]; } 
    else if (def.nodes === 1) { nodes = [{ id: 0 }]; } 
    else if (def.nodes === 3 && comp.type === 'MOSFET') { nodes = [{ id: 0 }, { id: 1 }, { id: 2 }]; }
    else if (comp.type === 'IC' && def.nodes === 14) { for(let i=0; i<14; i++) nodes.push({ id: i }); } 
    else if (def.isDigital && def.nodes === NUM_DIGITAL_IO) { for(let i=0; i<NUM_DIGITAL_IO; i++) nodes.push({ id: i }); }

    
    nodes.forEach(node => {
        // Get the absolute position of the node (post-rotation)
        // We use getNodeAbsCoords *without* comp.x/comp.y to get local coordinates for drawing the arc
        const nodeLocal = getNodeAbsCoords({ x: 0, y: 0, rotation: compRot, type: comp.type }, node.id);
        
        const nodeX = nodeLocal.x;
        const nodeY = nodeLocal.y;

        // Determine if the node is connected
        const isConnected = components.some(c => c.type === 'Wire' && c.from && c.to && (
            (c.from.id === comp.id && c.from.node === node.id) ||
            (c.to.id === comp.id && c.to.node === node.id)
        ));

        if (comp.type === 'Switch' && node.id === 0) return;

        ctx.fillStyle = isConnected ? '#10B981' : '#EF4444'; // Green if connected, Red if open
        ctx.beginPath();
        ctx.arc(nodeX, nodeY, 5, 0, Math.PI * 2); 
        ctx.fill();

        // Highlight the currently active node for connection (wire start point)
        if (connectingNode && connectingNode.id === comp.id && connectingNode.node === node.id) {
            ctx.strokeStyle = '#FBBF24';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
    });


    ctx.restore();
}

/** Draws a wire connection between two component nodes. */
function drawWire(wire) {
    const fromComp = components.find(c => c.id === wire.from.id);
    const toComp = components.find(c => c.id === wire.to.id);

    // CRITICAL FIX: Guard against wires connected to deleted components
    if (!fromComp || !toComp) return; 

    // Get absolute coordinates using the helper function (accounts for rotation)
    const fromCoords = getNodeAbsCoords(fromComp, wire.from.node);
    const toCoords = getNodeAbsCoords(toComp, wire.to.node);

    // Draw a simple straight line wire
    ctx.strokeStyle = '#374151'; // Darker wire color for clarity
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fromCoords.x, fromCoords.y);
    ctx.lineTo(toCoords.x, toCoords.y);
    ctx.stroke();
}

/** Clears the canvas and orchestrates the drawing of the grid, wires, and components. */
function drawCircuit() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    
    // CRITICAL FIX: Filter out any null/undefined components to prevent crashes
    const validComponents = components.filter(c => c); 
    
    // Draw Wires first so components sit on top
    validComponents.forEach(comp => {
        if (comp.type === 'Wire') {
            drawWire(comp);
        }
    });
    // Draw Components second
    validComponents.forEach(comp => {
        if (comp.type !== 'Wire') {
            drawComponent(comp);
        }
    });
}


// --- Interaction Helper Functions ---

/** Finds a component by checking if the coordinates fall within its bounding box. */
function findComponent(x, y) {
    // NOTE: Simple rectangular hit test; does not account for component rotation.
    for (const comp of components) {
        if (comp.type === 'Wire') continue;

        const def = ComponentTypes[comp.type];
        const dx = x - comp.x;
        const dy = y - comp.y;
        
        // Simple rectangular hit test
        if (Math.abs(dx) < def.width / 2 && Math.abs(dy) < def.height / 2) {
            return comp;
        }
    }
    return null;
}

/** Finds a connection node by checking if the coordinates fall within a small radius of the node point. */
function findNode(x, y) {
    for (const comp of components) {
        if (comp.type === 'Wire') continue;
        const def = ComponentTypes[comp.type];
        
        for (let i = 0; i < def.nodes; i++) {
             // getNodeAbsCoords already handles rotation
             const absCoords = getNodeAbsCoords(comp, i); 
             if (Math.abs(x - absCoords.x) < 10 && Math.abs(y - absCoords.y) < 10) {
                return { id: comp.id, node: i, x: absCoords.x, y: absCoords.y };
             }
        }
    }
    return null;
}

/** Finds a wire segment near the given coordinates for deletion using line-point distance calculation. */
function findWire(x, y) {
    const clickTolerance = 20; // Increased tolerance for easier clicking
    for (const wire of components) {
        if (wire.type !== 'Wire') continue;

        const fromComp = components.find(c => c.id === wire.from.id);
        const toComp = components.find(c => c.id === wire.to.id);

        if (!fromComp || !toComp) continue;

        const fromCoords = getNodeAbsCoords(fromComp, wire.from.node);
        const toCoords = getNodeAbsCoords(toComp, wire.to.node);

        const x1 = fromCoords.x;
        const y1 = fromCoords.y;
        const x2 = toCoords.x;
        const y2 = toCoords.y;

        const minX = Math.min(x1, x2) - clickTolerance;
        const maxX = Math.max(x1, x2) + clickTolerance;
        const minY = Math.min(y1, y2) - clickTolerance;
        const maxY = Math.max(y1, y2) + clickTolerance;

        if (x < minX || x > maxX || y < minY || y > maxY) {
            continue; 
        }

        const lengthSq = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
        if (lengthSq === 0) continue; 

        let t = ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / lengthSq;
        t = Math.max(0, Math.min(1, t));

        const closestX = x1 + t * (x2 - x1);
        const closestY = y1 + t * (y2 - y1);

        const distSq = (x - closestX) * (x - closestX) + (y - closestY) * (y - closestY);

        if (Math.sqrt(distSq) <= clickTolerance) {
            return wire;
        }
    }
    return null;
}

// --- Component Editor UI Functions ---

const editorCard = document.getElementById('component-editor-card');
const editorType = document.getElementById('editor-component-type');
const editorValueInput = document.getElementById('editor-component-value');
const editorUnit = document.getElementById('editor-unit');
const editorValueLabel = document.getElementById('component-value-label');
const multimeterModeSelector = document.getElementById('multimeter-mode-selector');
const editorMultimeterMode = document.getElementById('editor-multimeter-mode');
const rotateButton = document.getElementById('rotate-component'); 

/** Displays the editor card, handling mode switching for Multimeter vs. standard components. */
function showComponentEditor(comp) {
    selectedComponent = comp;
    const def = ComponentTypes[comp.type];

    // Filter out components that shouldn't open the editor at all
    if (!def.editable && comp.type !== 'Multimeter' && comp.type !== 'MOSFET' && comp.type !== 'IC' && comp.type !== 'DigitalInput' && comp.type !== 'DigitalOutput' && comp.type !== 'VCC' && comp.type !== 'Ground' && comp.type !== 'Switch') {
         hideComponentEditor();
         return;
    }
    
    // --- Rotation Button Visibility ---
    // Allow rotation for 2+ node components where rotation is electrically meaningful.
    if (def.nodes >= 2 && comp.type !== 'Switch' && comp.type !== 'LED' && comp.type !== 'Multimeter') {
         rotateButton.classList.remove('hidden');
         rotateButton.onclick = rotateComponent;
    } else {
         rotateButton.classList.add('hidden');
    }
    
    editorType.textContent = comp.type;
    
    // Logic for Multimeter (Mode selection)
    if (comp.type === 'Multimeter') {
        multimeterModeSelector.classList.remove('hidden');
        editorValueLabel.classList.add('hidden');
        editorMultimeterMode.value = comp.state.mode;

        // Override save button for Multimeter mode saving
        document.getElementById('save-component-value').onclick = () => {
            comp.state.mode = editorMultimeterMode.value;
            drawCircuit();
            hideComponentEditor();
            runSimulation(); // Recalculate measurement immediately
            callFriendAssistant(`User changed the Multimeter mode to ${comp.state.mode}.`);
        };

    } else if (def.editable) { // Standard editable components (Battery, Resistor, etc.)
        multimeterModeSelector.classList.add('hidden');
        editorValueLabel.classList.remove('hidden');

        editorValueInput.value = comp.value;
        editorUnit.textContent = def.unit;
        editorValueInput.min = (comp.type === 'Battery') ? 0.1 : 0.01;
        editorValueInput.step = (comp.type === 'Battery') ? 0.1 : 0.01;

        // Restore standard save button handler
        document.getElementById('save-component-value').onclick = saveComponentValue;
    } else {
        // For non-editable components (IC, MOSFET, Digital I/O), only show delete/rotate if applicable
        multimeterModeSelector.classList.add('hidden');
        editorValueLabel.classList.add('hidden');
        
        // Set save button to do nothing visible if value field is hidden
        document.getElementById('save-component-value').onclick = () => hideComponentEditor();
    }

    editorCard.classList.add('fixed', 'top-1/2', 'left-1/2', 'transform', '-translate-x-1/2', '-translate-y-1/2', 'z-[10000]', 'w-96');
    editorCard.classList.remove('hidden');
}

/** Rotates the currently selected component by 90 degrees clockwise. */
function rotateComponent() {
    if (!selectedComponent) return;

    // Initialize rotation if not set
    selectedComponent.rotation = selectedComponent.rotation || 0;
    
    // Increment rotation by 90 degrees
    selectedComponent.rotation += 90;
    if (selectedComponent.rotation >= 360) {
        selectedComponent.rotation = 0;
    }
    
    drawCircuit();
    runSimulation(); // Recalculate simulation state after a change in physical layout
    
    const newAngle = selectedComponent.rotation;
    callFriendAssistant(`User rotated the ${selectedComponent.type} to ${newAngle}° orientation.`, false);
}

       /** Hides the component editor card and deselects the component. */
function hideComponentEditor() {
    selectedComponent = null;
    const editorCard = document.getElementById('component-editor-card');
    const rotateButton = document.getElementById('rotate-component');
    const multimeterModeSelector = document.getElementById('multimeter-mode-selector');
    const editorValueLabel = document.getElementById('component-value-label');
    
    editorCard.classList.add('hidden');
    // Remove floating classes
    editorCard.classList.remove('fixed', 'top-1/2', 'left-1/2', 'transform', '-translate-x-1/2', '-translate-y-1/2', 'z-[10000]', 'w-96');
    
    multimeterModeSelector.classList.add('hidden');
    editorValueLabel.classList.remove('hidden');
    rotateButton.classList.add('hidden'); 
    drawCircuit(); 
}

/** Saves the new numerical value for a component. */
function saveComponentValue() {
    if (!selectedComponent) return;

    const newValue = parseFloat(editorValueInput.value);
    if (isNaN(newValue) || newValue <= 0) {
        showCustomAlert("Please enter a valid component value greater than zero.");
        return;
    }

    const componentType = selectedComponent.type;
    selectedComponent.value = newValue;
    drawCircuit();
    hideComponentEditor();
    runSimulation(); // Recalculate simulation after value change
    callFriendAssistant(`User changed the value of the ${componentType} to ${newValue}${ComponentTypes[componentType].unit}.`);
}

document.getElementById('delete-component').addEventListener('click', () => {
    if (!selectedComponent) return;
    const compToDelete = selectedComponent;
    const screenPos = canvasPointToScreen(compToDelete.x, compToDelete.y);

    showInlineConfirm(screenPos.x, screenPos.y, `Delete the selected ${compToDelete.type}? This also removes any attached wires.`, (confirmed) => {
        if (confirmed) {
            // Remove component from the main array
            components = components.filter(c => c.id !== compToDelete.id);
            
            // Remove all wires connected to this component's ID
            components = components.filter(c => 
                c.type !== 'Wire' || (c.from.id !== compToDelete.id && c.to.id !== compToDelete.id)
            );

            drawCircuit();
            runSimulation();
            hideComponentEditor();
            callFriendAssistant(`User deleted the ${compToDelete.type}.`);
        }
    });
});

// --- Canvas Click Handler (Placing, Connecting, Selecting, Toggling) ---
// --- Component Dragging (move placed parts anywhere on the canvas) ---
let draggingComponent = null;
let dragMoved = false;
let suppressNextClick = false;
let dragOffset = { x: 0, y: 0 };

canvas.addEventListener('mousedown', (e) => {
    // Don't start a drag while actively placing a new part or wiring nodes -
    // those flows are click-driven and shouldn't be interrupted.
    if (placingComponent || connectingNode) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    const comp = findComponent(mx, my);
    if (comp) {
        draggingComponent = comp;
        dragMoved = false;
        dragOffset.x = mx - comp.x;
        dragOffset.y = my - comp.y;
        canvas.style.cursor = 'grabbing';
    }
});

canvas.addEventListener('mousemove', (e) => {
    if (!draggingComponent) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    draggingComponent.x = mx - dragOffset.x;
    draggingComponent.y = my - dragOffset.y;
    dragMoved = true;
    drawCircuit();
});

function endComponentDrag() {
    if (!draggingComponent) return;
    // Snap to grid on release, same as when a part is first placed
    const snapped = getGridCoords(draggingComponent.x, draggingComponent.y);
    draggingComponent.x = snapped.x;
    draggingComponent.y = snapped.y;
    canvas.style.cursor = 'default';
    drawCircuit();
    if (dragMoved) {
        suppressNextClick = true; // the upcoming 'click' event is the tail end of this drag, not a real click
        runSimulation();
        callFriendAssistant(`User moved the ${draggingComponent.type} to a new position.`);
    }
    draggingComponent = null;
    dragMoved = false;
}
canvas.addEventListener('pointerup', endComponentDrag);
canvas.addEventListener('pointercancel', endComponentDrag);
canvas.addEventListener('pointerleave', endComponentDrag);

canvas.addEventListener('click', (e) => {
    // If we just finished dragging a component, swallow this click so
    // it doesn't also open the editor / toggle the part underneath.
    if (suppressNextClick) { suppressNextClick = false; return; }

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;
    const gridCoords = getGridCoords(clickX, clickY);

    if (window.isDeleteMode) {
        const target = findComponent(clickX, clickY) || findWire(clickX, clickY);
        if (target) {
            components = components.filter(part => part.id !== target.id &&
                (part.type !== 'Wire' || part.from.id !== target.id && part.to.id !== target.id));
            hideComponentEditor();
            runSimulation();
        }
        return;
    }

    // 1. Placing a new component
    if (placingComponent) {
        const newComp = {
            id: crypto.randomUUID(),
            type: placingComponent.type,
            value: placingComponent.value,
            x: gridCoords.x,
            y: gridCoords.y,
            rotation: 0, // Initialize rotation to 0 degrees
            connections: [] // Not strictly used but kept for schema completeness
        };
        
        // Initialize specific states 
        if (newComp.type === 'Switch') {
            newComp.state = { state: 'open' }; 
        } else if (newComp.type === 'LED') {
             newComp.state = { state: 'off' };
        } else if (newComp.type === 'Multimeter') {
             newComp.state = { mode: 'None', reading: 0 };
        } else if (newComp.type === 'MOSFET') {
             newComp.state = { model: placingComponent.model, gateOn: false };
             newComp.value = placingComponent.model; 
        } else if (newComp.type === 'IC') {
             newComp.state = { model: placingComponent.model };
             newComp.value = placingComponent.model;
        } else if (newComp.type === 'DigitalInput') {
             newComp.state = { inputs: [...digitalInputs] }; // Capture current global input state
        } else if (newComp.type === 'DigitalOutput') {
             newComp.state = { outputs: [...digitalOutputs] }; // Capture current global output state
        }

        components.push(newComp);
        placingComponent = null;
        document.body.style.cursor = 'default';
        drawCircuit();
        
        // --- AI Assistant Trigger ---
        if (newComp.type === 'IC') {
             // Trigger Teacher for IC component info
             const icInfo = IC_MODELS[newComp.value];
             callTeacherAssistant(newComp.type, newComp.value); 
        } else if (newComp.type === 'MOSFET') {
             // Trigger Teacher for MOSFET info upon placement
             callTeacherAssistant(newComp.type, newComp.value); 
        } else if (ComponentTypes[newComp.type].info) {
             // Trigger Teacher for generic component info upon placement
             callTeacherAssistant(newComp.type, newComp.type); 
        }
        
        // Trigger Friend for next step guidance
        callFriendAssistant("User placed a " + newComp.type);
        
        return;
    }

    // 2. Connecting nodes (Click on a red/green node)
    const clickedNode = findNode(clickX, clickY);
    if (clickedNode) {
        hideComponentEditor(); 
        if (!connectingNode) {
            // START connection sequence
            connectingNode = clickedNode;
            drawCircuit(); 
            return;
        } else if (connectingNode.id !== clickedNode.id || connectingNode.node !== clickedNode.node) {
            // END connection sequence (connected to a different node)
            
            const isDuplicate = components.some(c => 
                c.type === 'Wire' && (
                    (c.from.id === connectingNode.id && c.from.node === connectingNode.node && c.to.id === clickedNode.id && c.to.node === clickedNode.node) ||
                    (c.to.id === connectingNode.id && c.to.node === connectingNode.node && c.from.id === clickedNode.id && c.from.node === clickedNode.node)
                )
            );

            if (isDuplicate) {
                 showCustomAlert("A wire already exists between these two points.");
                 connectingNode = null;
                 drawCircuit();
                 return;
            }

            // Create and store the new wire object
            const wire = {
                id: crypto.randomUUID(),
                type: 'Wire',
                from: { id: connectingNode.id, node: connectingNode.node },
                to: { id: clickedNode.id, node: clickedNode.node },
                x: 0, y: 0 
            };
            
            components.push(wire);

            connectingNode = null;
            drawCircuit();
            runSimulation(); 

            callFriendAssistant(`User connected two components.`);
            return;
        }
    }

    // 3. Component Interaction (Selection or Toggling)
    const clickedComp = findComponent(clickX, clickY);
    if (clickedComp) {
        if (clickedComp.type === 'Switch') {
            clickedComp.state.state = clickedComp.state.state === 'open' ? 'closed' : 'open';
            drawCircuit();
            runSimulation(); 
            callFriendAssistant(`User toggled the ${clickedComp.type} to ${clickedComp.state.state}.`);
            return; 
        } 
        
        if (clickedComp.type === 'MOSFET') {
            // Trigger Teacher for concept explanation when user clicks the MOSFET symbol
            callTeacherAssistant(clickedComp.type, clickedComp.value);
            
            showCustomAlert("MOSFET state is now controlled by the Gate terminal (G, Node 2) connection.");
            return; 
        }
        
        // Show editor for all components (including IC, MOSFET, Digital I/O for rotation/delete)
        showComponentEditor(clickedComp);
        return;
    } 
    
    // 4. Wire deletion (Click on a wire segment)
    const clickedWire = findWire(clickX, clickY);
    if (clickedWire) {
        hideComponentEditor(); 
        showInlineConfirm(e.clientX, e.clientY, "Delete this wire connection?", (confirmed) => {
            if (confirmed) {
                components = components.filter(c => c.id !== clickedWire.id);
                drawCircuit();
                runSimulation();
                callFriendAssistant("User deleted a wire connection.");
            }
        });
        return;
    }

    // 5. Deselection / Cancel connection
    hideComponentEditor(); 
    if (connectingNode && !clickedNode) {
        connectingNode = null; // Cancel connection sequence
        drawCircuit();
    }
});

// --- Digital I/O Logic ---

/** Initializes the 8 input buttons and 8 output indicators. */
function initializeDigitalIO() {
    const inputContainer = document.getElementById('digital-inputs-container');
    const outputContainer = document.getElementById('digital-outputs-container');
    
    // Clear existing elements
    inputContainer.innerHTML = '';
    outputContainer.innerHTML = '';

    // Generate Input Buttons (0-7)
    for (let i = 0; i < NUM_DIGITAL_IO; i++) {
        const btn = document.createElement('button');
        btn.id = `input-${i}`;
        btn.dataset.index = i;
        btn.className = `input-button p-2 rounded-lg font-mono text-xs shadow transition duration-100 ease-in-out`;
        btn.onclick = toggleDigitalInput;
        inputContainer.appendChild(btn);
    }

    // Generate Output Indicators (0-7)
    for (let i = 0; i < NUM_DIGITAL_IO; i++) {
        const div = document.createElement('div');
        div.id = `output-${i}`;
        div.className = `io-indicator`;
        outputContainer.appendChild(div);
    }
    
    updateDigitalIOUI();
}

/** Toggles the state of a specific digital input and updates the UI. */
function toggleDigitalInput(event) {
    const index = parseInt(event.currentTarget.dataset.index);
    digitalInputs[index] = 1 - digitalInputs[index]; // Toggle 0 <-> 1
    
    // Update the state of all placed DigitalInput components
    components.filter(c => c.type === 'DigitalInput').forEach(comp => {
        comp.state.inputs[index] = digitalInputs[index];
    });

    updateDigitalIOUI();
    
    // Re-run simulation to update outputs
    runSimulation(); 
}

/** Updates the visual appearance of all digital I/O elements. */
function updateDigitalIOUI() {
    // Update Inputs
    digitalInputs.forEach((state, i) => {
        const btn = document.getElementById(`input-${i}`);
        if (btn) {
            const level = state === 1 ? 'H' : 'L';
            const colorClass = state === 1 ? 'bg-high-signal text-white hover:bg-green-700' : 'bg-low-signal text-gray-800 hover:bg-red-400';
            btn.textContent = `IN ${i}: ${level}`;
            btn.className = `input-button p-2 rounded-lg font-mono text-xs shadow transition duration-100 ease-in-out ${colorClass}`;
        }
    });

    // Update Outputs
    digitalOutputs.forEach((state, i) => {
        const div = document.getElementById(`output-${i}`);
        if (div) {
            const level = ({ 1: 'HIGH', 0: 'LOW', X: 'CONFLICT' })[state] || 'UNDRIVEN';
            const colorClass = ({ 1: 'bg-high-signal', 0: 'bg-low-signal', X: 'bg-orange-600' })[state] || 'bg-slate-500';
            div.textContent = `OUT ${i}: ${level}`;
            div.className = `io-indicator ${colorClass}`;
        }
    });
}


// --- Topology Helper: Union-Find for identifying electrical nets ---

/** Performs a depth-first search (DFS) to find all interconnected nodes (a net). */
function findNet(startCompId, startNodeId) {
    const queue = [{ id: startCompId, node: startNodeId }];
    const net = [];
    const visited = new Set();
    
    // Helper to create a unique key for visited nodes
    const getKey = (id, node) => `${id}:${node}`;

    while (queue.length > 0) {
        const current = queue.shift();
        const key = getKey(current.id, current.node);

        if (visited.has(key)) continue;
        visited.add(key);
        net.push(current);

        // Find all wires connected to the current node
        // CRITICAL FIX: Ensure c.from and c.to exist before checking node properties
        const connectingWires = components.filter(c => c.type === 'Wire' && c.from && c.to && (
            (c.from.id === current.id && c.from.node === current.node) ||
            (c.to.id === current.id && c.to.node === current.node)
        ));

        // Traverse through connected nodes
        for (const wire of connectingWires) {
            let nextCompId, nextNodeId;

            if (wire.from.id === current.id && wire.from.node === current.node) {
                // Current node is 'from', next is 'to'
                nextCompId = wire.to.id;
                nextNodeId = wire.to.node;
            } else {
                // Current node is 'to', next is 'from'
                nextCompId = wire.from.id;
                nextNodeId = wire.from.node;
            }

            const nextKey = getKey(nextCompId, nextNodeId);
            if (!visited.has(nextKey)) {
                queue.push({ id: nextCompId, node: nextNodeId });
            }
        }
    }
    return net;
}


/** Identifies all distinct electrical nets in the circuit. */
function calculateNets() {
    const netMap = new Map(); // Maps component-node key to net ID
    let nextNetId = 0;
    
    // Helper to get key: "compID:nodeID"
    const getKey = (id, node) => `${id}:${node}`;

    for (const comp of components) {
        if (comp.type === 'Wire') continue;

        const def = ComponentTypes[comp.type];
        for (let i = 0; i < def.nodes; i++) {
            const key = getKey(comp.id, i);

            // If this node hasn't been assigned to a net, start a new DFS
            if (!netMap.has(key)) {
                const net = findNet(comp.id, i);
                const netId = nextNetId++;
                
                for (const { id, node } of net) {
                    netMap.set(getKey(id, node), netId);
                }
            }
        }
    }
    return netMap;
}


// --- Simulation Logic ---

function runDigitalSimulation() {
    const { outputs, unsupported, unpowered, stable, conflict } =
        CircuitSimulator.solveDigital(components, calculateNets(), digitalInputs);
    digitalOutputs = outputs.values().next().value || Array(NUM_DIGITAL_IO).fill(null);
    for (const part of components.filter(part => part.type === 'DigitalOutput')) {
        part.state.outputs = outputs.get(part.id);
    }
    const status = document.getElementById('digital-status');
    const issues = [];
    if (!outputs.size) issues.push('Place a Digital Output block.');
    if (unpowered) issues.push('Connect pin 14 to VCC and pin 7 to Ground.');
    if (unsupported.length) issues.push('Reference only: ' + unsupported.join(', ') + '.');
    if (conflict || !stable) issues.push('Conflicting or unstable logic levels.');
    status.textContent = issues.join(' ') || 'Logic levels updated.';
    status.className = issues.length ? 'text-warning-red font-bold' : 'text-success-green font-bold';
    updateDigitalIOUI();
    drawCircuit();
}

function executeAnalysis() {
    hasRunSimulation = true;
    runSimulation();
    callFriendAssistant('User executed the circuit analysis.');
}

function runSimulation() {
    if (currentExperimentKey === 'DIGITAL_LOGIC' || currentExperimentKey === 'LOGIC_GATES') {
        runDigitalSimulation();
        return;
    }
    const result = CircuitSimulator.solveDC(components, calculateNets());
    const { voltage, resistance, amps, status, readings, currents, gateVoltages } = result;
    document.getElementById('output-v').textContent = voltage.toFixed(2) + ' V';
    document.getElementById('output-r').textContent = Number.isFinite(resistance)
        ? resistance.toFixed(2) + ' Ω' : '—';
    document.getElementById('output-i').textContent = amps.toFixed(4) + ' A';
    const statusElement = document.getElementById('simulation-status');
    const bias = [...gateVoltages.values()].map(vgs => 'VGS = ' + vgs.toFixed(2) + ' V');
    statusElement.textContent = 'Status: ' + [status, ...bias].join(' · ');
    statusElement.className = status === 'Running' ? 'text-success-green font-bold' : 'text-warning-red font-bold';
    const meterLabels = [];
    for (const part of components) {
        if (part.type === 'LED') part.state.state = (currents.get(part.id) || 0) > 0.001 ? 'on' : 'off';
        if (part.type === 'MOSFET') part.state.gateOn = currents.has(part.id);
        if (part.type !== 'Multimeter') continue;
        const reading = readings.get(part.id);
        part.state.reading = reading ?? '--';
        const value = reading === Infinity ? 'OL' : reading === undefined ? '—' : reading.toFixed(3) + ' ' + part.state.mode;
        meterLabels.push('Meter ' + (meterLabels.length + 1) + ': ' + value);
    }
    document.getElementById('multimeter-reading-output').textContent = meterLabels.join(' · ') || 'Multimeter: —';
    drawCircuit();
}

// --- Core Application Functions ---

/** Resets the entire circuit and simulation state. */
let hasRunSimulation = false; // tracks whether "EXECUTE ANALYSIS" has been clicked since last reset
let friendStepIndex = 0;      // which ordered step of the current experiment we're on
let lastFriendSnapshot = null; // previous circuit snapshot, used to detect wrong-step mistakes

function resetCircuit() {
    components = [];
    placingComponent = null;
    window.isDeleteMode = false;
    document.body.style.cursor = 'default';
    selectedComponent = null;
    connectingNode = null;
    hasRunSimulation = false;
    friendStepIndex = 0; lastFriendSnapshot = null;
    // Reset Digital I/O state
    digitalInputs = Array(NUM_DIGITAL_IO).fill(0);
    digitalOutputs = Array(NUM_DIGITAL_IO).fill(null);
    updateDigitalIOUI();
    
    drawCircuit();
    runSimulation(); // This will reset outputs to 0 and call drawCircuit again
    hideComponentEditor();
    callFriendAssistant(`Circuit was reset for the ${EXPERIMENTS[currentExperimentKey].name} experiment.`, 1); // Low frustration on reset
}

/** Updates the UI and internal state based on the selected experiment. */
function updateExperiment(key) {
    currentExperimentKey = key;
    hasRunSimulation = false;
    const exp = EXPERIMENTS[key];
    friendStepIndex = 0; lastFriendSnapshot = null;
    
    // 1. Update Title and Goal Text
    currentGoalText = exp.goal;
    document.getElementById('experiment-title').textContent = 'Experiment: ' + exp.name;
    document.getElementById('experiment-goal-text').textContent = exp.goal;
    
    // 2. Handle Panels (Analog vs Digital)
    const analogPanel = document.getElementById('simulation-results-card');
    const digitalPanel = document.getElementById('digital-interface-panel');
    
    if (key === 'DIGITAL_LOGIC' || key === 'LOGIC_GATES') {
        analogPanel.classList.add('hidden');
        digitalPanel.classList.remove('hidden');
    } else {
        analogPanel.classList.remove('hidden');
        digitalPanel.classList.add('hidden');
    }

    document.getElementById('digital-lab-guide').classList.toggle('hidden', key !== 'LOGIC_GATES');

    const opAmpSelected = key === 'OPAMP';
    document.getElementById('measurements-panel').classList.toggle('hidden', key !== 'MEASUREMENTS');
    document.getElementById('component-library').classList.toggle('hidden', opAmpSelected);
    if (opAmpSelected) {
        hideComponentEditor();
        closeExperimentOne();
        closeMeasurementsLab();
        closeDiodeLab();
        closeRectifierLab();
        closeCEAmpLab();
    }
    document.getElementById('op-amp-lab').classList.toggle('hidden', !opAmpSelected);
    document.getElementById('circuit-controls').classList.toggle('hidden', opAmpSelected);
    if (opAmpSelected) {
        document.getElementById('main-canvas-anchor').classList.add('hidden');
        document.getElementById('simulation-results-card').classList.add('hidden');
        callTeacherAssistant('Experiment_Overview', exp.name);
        return;
    }

    document.getElementById("main-canvas-anchor").classList.remove("hidden");

    // 3. Handle Experiment 1 Popup Logic
    if (key === 'EXP_1_THEORY') {
        openExperimentOne(); // Open the window
    } else {
        closeExperimentOne(); // Close it if they switch to something else
    }

    // 3b. Handle Measurements Lab Popup Logic (its own dedicated window)
    if (key === 'MEASUREMENTS') {
        openMeasurementsLab();
    } else {
        closeMeasurementsLab();
    }

    // 3c. Handle Diode V-I Lab Popup Logic (its own dedicated window)
    if (key === 'DIODE_VI') {
        openDiodeLab();
    } else {
        closeDiodeLab();
    }

    // 3d. Handle Bridge Rectifier Lab Popup Logic (its own dedicated window)
    if (key === 'RECTIFIER') {
        openRectifierLab();
    } else {
        closeRectifierLab();
    }

    // 3e. Handle BJT CE Amplifier Lab Popup Logic (its own dedicated window)
    if (key === 'CE_AMPLIFIER') {
        openCEAmpLab();
    } else {
        closeCEAmpLab();
    }

    // 4. Reset Circuit Logic
    if (components.length > 0) {
        showCustomConfirm(`Do you want to clear the canvas and start the new experiment: ${exp.name}?`, (confirmed) => {
            if (confirmed) {
                resetCircuit();
                callTeacherAssistant('Experiment_Overview', exp.name);
            } else {
                // If they cancel, just update the AI context but keep components
                callFriendAssistant(`User switched to ${exp.name} but kept existing components.`, 1);
            }
        });
    } else {
        resetCircuit();
        callTeacherAssistant('Experiment_Overview', exp.name);
    }
}

// --- AI Tutor / LLM Functionality (Dual Assistant) ---

/**
 * Requests an assistant reply and optionally displays it.
 * @param {string} systemPrompt - Instructions for the model's persona and task.
 * @param {object} payload - The complete API payload object.
 * @param {string} responseAreaId - ID of the HTML element to display the response.
 * @param {string} loadingIndicatorId - ID of the HTML element for the loading spinner.
 * @returns {Promise<string>} The raw text response.
 */
async function genericAPICaller(systemPrompt, payload, responseAreaId, loadingIndicatorId) {
    // SAFE CHECK: Only get the elements if the IDs were actually provided
    const loadingIndicator = loadingIndicatorId ? document.getElementById(loadingIndicatorId) : null;
    const responseArea = responseAreaId ? document.getElementById(responseAreaId) : null;
    
    if (loadingIndicator) loadingIndicator.classList.remove('hidden');
    
    // Construct the message for the backend API
    const message = {
        systemPrompt: systemPrompt,
        userQuery: payload.contents[0].parts[0].text
    };
    
    try {
        const text = await requestAssistant(message);
        
        // Display response IF a response area was provided
        if (responseArea) {
            if (text && text !== 'API_ERROR') appendChatMessage(responseAreaId, text);
            else appendChatMessage(responseAreaId, 'Assistant unavailable. Try again shortly.', 'text-warning-red');
        }
        
        if (loadingIndicator) loadingIndicator.classList.add('hidden');
        return text; // Return the raw text back to the component card
        
    } catch (error) {
        console.error("Backend API Error:", error);
        if (responseArea) {
            appendChatMessage(responseAreaId, `Error connecting to the Assistant. (${error.message})`);
        }
        if (loadingIndicator) loadingIndicator.classList.add('hidden');
        return "API_ERROR";
    }
}

/**
 * Teacher Assistant: Explains concepts, components, and theoretical background.
 * @param {string} subjectType - The component type or the string 'Experiment_Overview'.
 * @param {string} subjectValue - The component value (e.g., '74LS00') or the experiment name.
 */
/**
 * Updated Teacher Assistant: Shows text AND speaks it
 */
async function callTeacherAssistant(subjectType, subjectValue) {
    const systemPrompt = `You are 'Teacher Assistant', a friendly physics professor. Explain circuit theory concepts clearly and concisely in one short paragraph. Do not give building instructions.`;
    
    let userQuery;
    
    // Define the user query based on what was clicked
    if (subjectType === 'Experiment_Overview') {
        userQuery = `The user selected a new experiment: ${subjectValue}. Explain the main goal and conceptual significance of this experiment in a concise, informative paragraph.`;
    } else if (subjectType === 'IC') {
         // Check if we have info in our local IC_MODELS list
         const icDesc = (typeof IC_MODELS !== 'undefined' && IC_MODELS[subjectValue]) ? IC_MODELS[subjectValue].desc : '';
         userQuery = `Explain the digital IC model ${subjectValue}. ${icDesc ? 'Context: ' + icDesc : ''}`;
    } else if (subjectType === 'MOSFET') {
         userQuery = `Explain the three terminals (Gate, Drain, Source) of a MOSFET and how Vgs controls the current.`;
    } else {
         userQuery = `Explain the function of the ${subjectType} component in a circuit.`;
    }
    
    const payload = { contents: [{ parts: [{ text: userQuery }] }] };

    // 1. Call API to SHOW the text
    genericAPICaller(systemPrompt, payload, 'teacher-response-area', 'teacher-loading-indicator')
        .then(responseText => {
            // 2. Once shown, SPEAK the text
            if (responseText && responseText !== "API_ERROR") {
                // Remove symbols like * or # so it reads smoothly
                const cleanText = responseText.replace(/[*#_`]/g, ''); 
                speakText(cleanText);
            }
        });
}

/**
 * Friend Assistant: Provides real-time, step-by-step guidance and feedback. (Core logic)
 * @param {string} action - The last action performed by the user (or transcribed speech query).
 * @param {number} [frustrationLevel=3] - User's perceived frustration level (1=Calm, 10=Frustrated).
 */
/**
 * Builds a plain, structured snapshot of what's really on the canvas
 * right now (components + wiring + whether Run has been clicked),
 * used both by the deterministic step-checks and by the LLM when a
 * direct question needs answering.
 */
function getCircuitSnapshot() {
    const nets = calculateNets();
    const simpleCircuitState = components
        .filter(c => c.type !== 'Wire')
        .map(c => ({
            id: c.id, type: c.type, value: c.value, nodes: ComponentTypes[c.type].nodes, nets: Array.from({ length: ComponentTypes[c.type].nodes }, (_, pin) => nets.get(c.id + ":" + pin)), rotation: c.rotation || 0,
            node0Connected: components.some(w => w.type === 'Wire' && w.from && w.to && (w.from.id === c.id && w.from.node === 0 || w.to.id === c.id && w.to.node === 0)),
            node1Connected: components.some(w => w.type === 'Wire' && w.from && w.to && (w.from.id === c.id && w.from.node === 1 || w.to.id === c.id && w.to.node === 1)),
            node2Connected: c.type === 'MOSFET' ? components.some(w => w.type === 'Wire' && w.from && w.to && (w.from.id === c.id && w.from.node === 2 || w.to.id === c.id && w.to.node === 2)) : false,
            mode: c.state && c.state.mode ? c.state.mode : null
        }));
    return {
        components: simpleCircuitState,
        wireCount: components.filter(c => c.type === 'Wire').length,
        digitalInputs: digitalInputs,
        hasRun: hasRunSimulation
    };
}

function describeCircuitState(state) {
    if (state.components.length === 0) return "The canvas is completely empty. No components have been placed yet.";
    return state.components.map(c => {
        const wired = [];
        if (c.node0Connected) wired.push('terminal 1 wired');
        if (c.node1Connected) wired.push('terminal 2 wired');
        if (c.nodes >= 3 && c.node2Connected) wired.push('terminal 3 wired');
        const wiredStr = wired.length ? wired.join(', ') : 'not wired yet';
        const modeStr = c.mode && c.mode !== 'None' ? `, mode: ${c.mode}` : '';
        return `- ${c.type}${c.value !== undefined ? ` (${c.value})` : ''}: ${wiredStr}${modeStr}.`;
    }).join('\n');
}

/**
 * Appends a new bubble to an assistant panel's chat log instead of
 * replacing its contents - so past questions/answers stay visible,
 * and closing/reopening the drawer never erases anything (the drawer
 * toggle only slides the panel, it never touches this DOM content).
 */
function appendChatMessage(areaId, message, className = "text-gray-700") {
    const area = document.getElementById(areaId);
    if (!area) return;
    const wrapper = document.createElement('div');
    wrapper.className = 'chat-log-entry chat-bubble text-sm ' + className;
    wrapper.textContent = message;
    area.appendChild(wrapper);
    area.scrollTop = area.scrollHeight;
}

function toSingleLine(text, maxLen = 160) {
    if (!text) return text;
    let t = text.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
    const firstSentence = t.match(/^.*?[.!?](?=\s|$)/);
    if (firstSentence && firstSentence[0].length > 0) t = firstSentence[0];
    if (t.length > maxLen) t = t.slice(0, maxLen - 1).trim() + '…';
    return t;
}

/**
 * Friend Assistant: reads the REAL canvas/circuit state and walks the
 * student through the experiment's real steps one at a time.
 * - Step progression is deterministic (based on the actual circuit),
 *   never guessed by an LLM: a step only advances once its check()
 *   passes against the real component/wire data.
 * - The LLM is only called when the user asks an actual question or
 *   reports being stuck (a "doubt"), so it can explain / help debug.
 */
/**
 * Compares the circuit snapshot BEFORE and AFTER the user's last
 * action against what the current step actually expects. Returns a
 * warning string if the action looks wrong, or null if it looks fine
 * (or there isn't enough info yet to tell).
 */
function detectMistake(step, prevSnapshot, snapshot) {
    if (!step || !step.expect || !prevSnapshot) return null;

    if (step.expect.kind === 'place') {
        const prevIds = new Set(prevSnapshot.components.map(c => c.id));
        const newComps = snapshot.components.filter(c => !prevIds.has(c.id));
        const wrongComp = newComps.find(c => c.type !== step.expect.type);
        if (wrongComp) {
            return `⚠️ That's a ${wrongComp.type}, not a ${step.expect.type} - this step needs a ${step.expect.type}. Delete it and place the right part.`;
        }
    }

    if (step.expect.kind === 'wire') {
        if (snapshot.wireCount > prevSnapshot.wireCount) {
            return `⚠️ That wire doesn't complete the connection this step needs yet - double check which terminals you joined.`;
        }
    }

    if (step.expect.kind === 'mode') {
        const prevMeter = prevSnapshot.components.find(c => c.type === 'Multimeter');
        const meter = snapshot.components.find(c => c.type === 'Multimeter');
        if (meter && prevMeter && meter.mode !== prevMeter.mode && (!meter.mode || meter.mode === 'None')) {
            return `⚠️ The Multimeter still needs a mode selected (Voltmeter or Ohmmeter) before you Save.`;
        }
    }

    return null;
}

async function callFriendAssistant(action, frustrationLevel = 3) {
    lastAction = action;
    const responseArea = document.getElementById('friend-response-area');
    const exp = EXPERIMENTS[currentExperimentKey];
    const snapshot = getCircuitSnapshot();
    const isDirectQuestion = action.includes('typed a specific question') || action.includes('User spoke');

    const steps = exp.steps || [];
    if (!isDirectQuestion && !steps.length) return;

    // --- Deterministic step advancement (only for real actions, not direct questions) ---
    if (!isDirectQuestion && steps.length > 0) {
        const prevSnapshot = lastFriendSnapshot;
        const stepBeforeAdvancing = steps[friendStepIndex];

        // Advance past any steps whose check() already passes (skips
        // ahead if the user did several things at once), then show
        // the first step that is NOT yet complete.
        while (friendStepIndex < steps.length && steps[friendStepIndex].check(snapshot)) {
            friendStepIndex++;
        }

        let message;
        if (friendStepIndex >= steps.length) {
            message = "✅ All steps complete! Review your results below.";
        } else if (stepBeforeAdvancing && friendStepIndex === steps.indexOf(stepBeforeAdvancing)) {
            // Still on the same step as before this action - check whether
            // the action that just happened was actually a mistake.
            const mistake = detectMistake(stepBeforeAdvancing, prevSnapshot, snapshot);
            message = mistake || steps[friendStepIndex].text;
        } else {
            message = steps[friendStepIndex].text;
        }

        lastFriendSnapshot = snapshot;

        if (responseArea) {
            const isWarning = message.startsWith('⚠️');
            appendChatMessage('friend-response-area', message, isWarning ? 'text-red-600' : 'text-gray-700');
        }
        return; // No LLM call needed - this is fully deterministic and instant.
    }

    lastFriendSnapshot = snapshot;

    // --- Direct question / doubt: ground the LLM in the real circuit and step list ---
    const circuitDescription = describeCircuitState(snapshot);
    const stepsList = steps.map((s, i) => `${i + 1}. ${s.text}`).join('\n');

    let guidanceTone;
    if (frustrationLevel >= 9) guidanceTone = "Student is EXTREMELY frustrated. Be as blunt and simple as possible.";
    else if (frustrationLevel >= 7) guidanceTone = "Student is very frustrated. Be direct and clear, no fluff.";
    else if (frustrationLevel >= 5) guidanceTone = "Student is a bit frustrated. Be clear and encouraging.";
    else guidanceTone = "Student is calm. Be friendly and brief.";

    const systemPrompt = `You are Friend Assistant, a hands-on lab partner watching the student's circuit canvas live.

Experiment: ${currentGoalText}

The correct ordered steps to finish this experiment are:
${stepsList || "(no fixed step list for this experiment - use the goal above)"}

What is actually on the canvas right now:
${circuitDescription}

Digital Inputs currently: ${digitalInputs.join('')}.

The user asked a direct question or said they're stuck - answer it or help debug, grounded in the real canvas state above.

STRICT OUTPUT RULES:
1. Reply in 1-3 short sentences, no more.
2. No step numbers, no bullet lists, no generic theory dumps - be concrete and reference what's actually on the canvas.
3. ${guidanceTone}`;

    const userQuery = `Last User Action / Question: ${action}.`;
    const payload = { contents: [{ parts: [{ text: userQuery }] }] };
    const rawText = await genericAPICaller(systemPrompt, payload, null, 'friend-loading-indicator');
    const text = (rawText && rawText !== "API_ERROR") ? toSingleLine(rawText, 260) : rawText;

    if (responseArea) {
        if (text && text !== "API_ERROR") {
            appendChatMessage('friend-response-area', text);
        } else {
            appendChatMessage('friend-response-area', `Error connecting to the Assistant.`);
        }
    }

}

// --- Text-to-Speech (TTS) Logic ---
let teacherVoiceEnabled = false; // Default: Voice OFF
const synth = window.speechSynthesis;

// 1. Toggle Button Logic
const speakBtn = document.getElementById('teacher-speak-toggle');
const speakIcon = document.getElementById('speaker-icon');

if (speakBtn) {
    speakBtn.addEventListener('click', () => {
        teacherVoiceEnabled = !teacherVoiceEnabled;
        
        if (teacherVoiceEnabled) {
            speakIcon.textContent = "🔊"; // Unmuted icon
            speakBtn.classList.add('text-primary-blue', 'border-primary-blue');
            speakBtn.classList.remove('text-gray-400', 'border-gray-200');
            speakText("Voice mode activated. I will now explain concepts out loud."); 
        } else {
            speakIcon.textContent = "🔇"; // Muted icon
            speakBtn.classList.remove('text-primary-blue', 'border-primary-blue');
            speakBtn.classList.add('text-gray-400', 'border-gray-200');
            synth?.cancel();
        }
    });
}

/**
 * Core function to speak text using browser API
 */
function speakText(text) {
    if (!teacherVoiceEnabled || !synth) return;

    // Stop any previous speech so they don't overlap
    synth.cancel();

    // Create the speech object
    const utterance = new SpeechSynthesisUtterance(text);
    
    // OPTIONAL: Try to find a good English voice
    const voices = synth.getVoices();
    const preferredVoice = voices.find(v => v.name.includes('Google US English')) || voices.find(v => v.lang.includes('en-US')) || voices[0];
    if (preferredVoice) utterance.voice = preferredVoice;

    // Professor Tone Settings
    utterance.rate = 1.0;  // Normal speed
    utterance.pitch = 1.0; // Normal pitch
    utterance.volume = 1.0; 

    synth.speak(utterance);
}


const inputBox = document.getElementById('friend-text-query');
function submitQuestion() {
    const question = inputBox.value.trim();
    if (!question) return;
    inputBox.value = '';
    appendChatMessage('friend-response-area', 'You: ' + question);
    callFriendAssistant('User typed a specific question: ' + question);
}
document.getElementById('send-friend-query-btn').addEventListener('click', submitQuestion);
inputBox.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) submitQuestion();
});

// --- Voice Chat Button Event Listener ---
document.getElementById('start-voice-chat-btn').addEventListener('click', startVoiceChat);
        


// --- VTT and Sentiment Analysis Logic ---

/** Initiates the Web Speech API recognition process. */
function startVoiceChat() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btn = document.getElementById('start-voice-chat-btn');
    const transcribedOutput = document.getElementById('transcribed-text-output');
    
    if (!SpeechRecognition) {
        showCustomAlert("Voice recognition is not supported in this browser (use Chrome or Edge).");
        return;
    }
    
    // Stop any previous instance
    if (speechRecognition) {
        speechRecognition.stop();
    }

    const recognition = new SpeechRecognition(); // Local declaration for handler access
    speechRecognition = recognition;
    
    recognition.continuous = false; // Only get one result
    recognition.lang = 'en-US';
    
    // VISUAL FEEDBACK
    transcribedOutput.textContent = "Waiting for microphone...";
    transcribedOutput.classList.remove('hidden');
    btn.classList.replace('bg-red-400', 'bg-warning-red');

    recognition.onaudiostart = () => {
        btn.textContent = "🔊 Recording...";
        transcribedOutput.textContent = "Listening...";
    };
    
    recognition.onresult = (event) => {
        const voiceQuery = event.results[0][0].transcript;
        
        // Display the final, successful transcription
        transcribedOutput.textContent = `Query Transcribed: "${voiceQuery}"`;
        
        analyzeVoiceInput(voiceQuery);
        // Reset is handled by onend/onerror
    };

    recognition.onerror = (event) => {
        console.error('Speech Recognition Error:', event.error);
        let message;
        if (event.error === 'no-speech') {
            message = "No speech detected. Please check your microphone and speak clearly.";
        } else if (event.error === 'not-allowed') {
            message = "Microphone permission denied. Check your browser settings.";
        } else {
            message = `Voice input failed. Error: ${event.error}. Note: HTTPS is required.`;
        }
        
        btn.textContent = "🎙️ Error/Timeout";
        btn.classList.replace('bg-warning-red', 'bg-red-400');
        transcribedOutput.textContent = `VTT Error: ${event.error}`;
        showCustomAlert(message);
    };
    
    recognition.onend = () => {
         // Ensure button resets after recognition session ends
         btn.textContent = "🎙️ START VOICE CHAT";
         btn.classList.replace('bg-warning-red', 'bg-red-400');
    };

    try {
        recognition.start();
    } catch (e) {
        if (e.name === 'InvalidStateError') {
             showCustomAlert("Voice recognition already active. Please wait or try again.");
        } else {
             console.error("Start Error:", e);
        }
    }
}

/**
 * Analyzes the transcribed text for sentiment using the LLM and calls the Friend Assistant.
 * The assistant returns a JSON classification that is validated before use.
 */
async function analyzeVoiceInput(voiceQuery) {
    if (!voiceQuery) return;
    
    const sentimentSystemPrompt = `You are an advanced sentiment and frustration analyzer for students doing circuit experiments.

Analyze the user's voice input and detect their frustration level (1-10) based on:
- Tone indicators: words like "confused", "stuck", "don't understand", "help", "frustrated", "annoyed"
- Urgency: words like "please", "really need", "desperately"
- Negativity: words like "not working", "failed", "error", "wrong", "can't"
- Repetition: repeated questions or mentions of same problem
- Strong language: "what the hell", "damn", "why won't", etc.

Frustration Levels:
1-3: Calm, neutral questions ("what is", "how do I", "can you explain")
4-6: Slightly confused or stuck ("I don't understand", "this isn't working", "I'm stuck")
7-8: Frustrated ("nothing works", "I can't figure this out", "please help", "this is confusing")
9-10: Very frustrated ("I give up", "this is impossible", "why isn't this working", repeated failures)

Output a JSON with frustration_score (1-10) and clean_query (the actual question/problem).`;

    const sentimentQuery = `Analyze this student's voice input during a circuit experiment for frustration level (1-10) and extract their main question or problem:

"${voiceQuery}"

Consider the context: They are building electronic circuits and may be stuck on component placement, wiring, or understanding concepts. Be sensitive to subtle frustration indicators.`;

    const sentimentPayload = {
        contents: [{ parts: [{ text: sentimentQuery }] }],
        generationConfig: {
             responseMimeType: "application/json",
             responseSchema: {
                  type: "OBJECT",
                  properties: {
                      "frustration_score": { 
                          "type": "INTEGER", 
                          "description": "Frustration level from 1 (calm/curious) to 10 (extremely frustrated/giving up). Consider tone, word choice, and emotional indicators." 
                      },
                      "clean_query": { 
                          "type": "STRING", 
                          "description": "The student's core question or problem, clearly restated without emotional words." 
                      },
                      "detected_emotions": {
                          "type": "STRING",
                          "description": "Brief note on detected emotional state (e.g., 'confused', 'frustrated', 'calm', 'stuck')."
                      }
                  },
                  "propertyOrdering": ["frustration_score", "clean_query", "detected_emotions"]
             }
        }
    };
    let finalFrustrationLevel = 3;
    let finalQuery = voiceQuery;
    
    try {
        // Use the new backend API call instead of direct Gemini API
        const sentimentMessage = {
            systemPrompt: sentimentSystemPrompt,
            userQuery: sentimentQuery,
            generationConfig: sentimentPayload.generationConfig
        };
        
        const responseText = await requestAssistant(sentimentMessage);
        
        if (responseText && responseText !== "API_ERROR") {
            // Attempt to parse the response as JSON
            try {
                const parsedData = JSON.parse(responseText);
                if (!Number.isInteger(parsedData.frustration_score) ||
                    parsedData.frustration_score < 1 || parsedData.frustration_score > 10 ||
                    typeof parsedData.clean_query !== 'string' || !parsedData.clean_query.trim()) {
                    throw new Error('Invalid sentiment response');
                }
                finalFrustrationLevel = parsedData.frustration_score;
                finalQuery = parsedData.clean_query;
                
                // Display emotion detection feedback to user
                const transcribedOutput = document.getElementById('transcribed-text-output');
                const emotionNote = parsedData.detected_emotions ? ` (Detected: ${parsedData.detected_emotions})` : '';
                transcribedOutput.textContent = `Query: "${finalQuery}" | Frustration: ${finalFrustrationLevel}/10${emotionNote}`;
            } catch (parseError) {
                console.error("JSON parsing failed:", parseError);
                throw new Error("JSON parsing failed.");
            }
        } else {
            throw new Error("Backend API response was empty or API_ERROR");
        }
    } catch (e) {
        console.error("Sentiment Analysis Error. Using default score.", e);
        finalQuery = voiceQuery;
    }

    // 2. Pass to the Friend Assistant for guidance
    callFriendAssistant(`User spoke (Frustration ${finalFrustrationLevel}/10): "${finalQuery}".`, finalFrustrationLevel);
}

// --- Event Listeners and Initialization ---

// Component Placement Buttons (DC Components)
document.getElementById('add-battery').addEventListener('click', () => {
    placingComponent = ComponentTypes.Battery;
    placingComponent.type = 'Battery';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-resistor').addEventListener('click', () => {
    placingComponent = ComponentTypes.Resistor;
    placingComponent.type = 'Resistor';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-capacitor').addEventListener('click', () => {
    placingComponent = ComponentTypes.Capacitor;
    placingComponent.type = 'Capacitor';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-inductor').addEventListener('click', () => {
    placingComponent = ComponentTypes.Inductor;
    placingComponent.type = 'Inductor';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-led').addEventListener('click', () => {
    placingComponent = ComponentTypes.LED;
    placingComponent.type = 'LED';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-switch').addEventListener('click', () => {
    placingComponent = ComponentTypes.Switch;
    placingComponent.type = 'Switch';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-multimeter').addEventListener('click', () => {
    placingComponent = ComponentTypes.Multimeter;
    placingComponent.type = 'Multimeter';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

// --- VCC/Ground Component Buttons ---
document.getElementById('add-vcc').addEventListener('click', () => {
    placingComponent = ComponentTypes.VCC;
    placingComponent.type = 'VCC';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-ground').addEventListener('click', () => {
    placingComponent = ComponentTypes.Ground;
    placingComponent.type = 'Ground';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

// --- Digital I/O Component Buttons (NEW) ---
document.getElementById('add-digital-in').addEventListener('click', () => {
    placingComponent = ComponentTypes.DigitalInput;
    placingComponent.type = 'DigitalInput';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});

document.getElementById('add-digital-out').addEventListener('click', () => {
    placingComponent = ComponentTypes.DigitalOutput;
    placingComponent.type = 'DigitalOutput';
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    callTeacherAssistant(placingComponent.type, placingComponent.type);
});


// --- MOSFET Selection Logic ---
document.getElementById('add-mosfet').addEventListener('click', () => {
    document.getElementById('mosfet-selection-modal').classList.remove('hidden');
    hideComponentEditor();
    callTeacherAssistant('MOSFET', 'MOSFET'); 
});

document.getElementById('place-mosfet-btn').addEventListener('click', () => {
    const selector = document.getElementById('mosfet-model-select');
    const selectedModel = selector.value;
    
    if (selectedModel) {
        const tempMosfet = { ...ComponentTypes.MOSFET, type: 'MOSFET', model: selectedModel };
        placingComponent = tempMosfet;
        document.body.style.cursor = 'crosshair';
        document.getElementById('mosfet-selection-modal').classList.add('hidden');
        showCustomAlert(`Ready to place ${selectedModel} MOSFET. Click on the canvas.`);
    } else {
        showCustomAlert("Please select a MOSFET model first.");
    }
});

// --- IC Selection Logic ---
document.getElementById('add-ic').addEventListener('click', () => {
    document.getElementById('ic-selection-modal').classList.remove('hidden');
    hideComponentEditor();
    callTeacherAssistant('IC', 'IC');
});

document.getElementById('place-ic-btn').addEventListener('click', () => {
    const selector = document.getElementById('ic-model-select');
    const selectedModel = selector.value;
    
    if (selectedModel) {
        const tempIC = { ...ComponentTypes.IC, type: 'IC', model: selectedModel };
        placingComponent = tempIC;
        document.body.style.cursor = 'crosshair';
        document.getElementById('ic-selection-modal').classList.add('hidden');
        showCustomAlert(`Ready to place ${selectedModel} IC. Click on the canvas.`);
    } else {
        showCustomAlert("Please select an IC model first.");
    }
});


// Close modals if the user clicks outside the content area
document.getElementById('mosfet-selection-modal').addEventListener('click', (e) => {
    if (e.target.id === 'mosfet-selection-modal') {
         document.getElementById('mosfet-selection-modal').classList.add('hidden');
    }
});
document.getElementById('ic-selection-modal').addEventListener('click', (e) => {
    if (e.target.id === 'ic-selection-modal') {
         document.getElementById('ic-selection-modal').classList.add('hidden');
    }
});


document.getElementById('add-wire').addEventListener('click', () => {
    placingComponent = null; 
    document.body.style.cursor = 'default';
    showCustomAlert("To connect components, click on the red connection point (node) on the side of the first component, then click the node of the second component. The wire will be created automatically! To delete a wire, just click on it.");
    callTeacherAssistant('Wire', 'Wire');
});

// Reset Button
document.getElementById('reset-circuit').addEventListener('click', () => {
    showCustomConfirm("Are you sure you want to reset the circuit and clear all components?", (confirmed) => {
        if (confirmed) {
            resetCircuit();
        }
    });
});

// Experiment Selector Change Listener
document.getElementById('experiment-select').addEventListener('change', (e) => {
    updateExperiment(e.target.value);
});

// Main Simulation Run Button
document.getElementById('run-simulation').addEventListener('click', executeAnalysis);

// --- EXPERIMENT 1 LOGIC ---

function openExperimentOne() {
    document.getElementById('experiment-one-modal').classList.remove('hidden');
    // Trigger Teacher Explanation
    callTeacherAssistant('Experiment_Overview', 'Study of Components');
}

function closeExperimentOne() {
    document.getElementById('experiment-one-modal').classList.add('hidden');
    // Safety: Teleport canvas back to main screen if they close while in the sandbox
    const mainAnchor = document.getElementById('main-canvas-anchor');
    const canvasContainer = document.getElementById('canvas-container');
    if (mainAnchor && canvasContainer) {
        mainAnchor.appendChild(canvasContainer);
        canvasContainer.className = "w-full overflow-hidden rounded-xl shadow-2xl border-4 border-slate-300 bg-[#F8F8FF]";
        resizeCanvas();
    }
}

/** Opens the dedicated Measurements Lab window (CRO + Function Generator) */
function openMeasurementsLab() {
    document.getElementById('measurements-modal').classList.remove('hidden');
    callTeacherAssistant('Experiment_Overview', 'Measurements: CRO, Function Generator & Multimeter');
    // Redraw once visible, since canvas sizing can be off while display:none
    requestAnimationFrame(() => { if (typeof initFunctionGeneratorCRO === 'function') initFunctionGeneratorCRO(); });
}

function closeMeasurementsLab() {
    document.getElementById('measurements-modal').classList.add('hidden');
    if (croAnimId) { cancelAnimationFrame(croAnimId); croAnimId = null; }
}

/** Function Generator waveform selector buttons (Sine/Square/Triangle) */
function setFgWaveform(wave, btnEl) {
    const select = document.getElementById('fg-waveform');
    select.value = wave;
    select.dispatchEvent(new Event('input'));
    document.querySelectorAll('.fg-wave-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
}

// =====================================================================
// DIODE V-I CHARACTERISTICS LAB
// Uses the real Shockley diode equation (I = Is*(exp(V/(n*Vt)) - 1))
// with material-specific Is/n tuned so the knee lands at the expected
// ~0.7V (Silicon) / ~0.3V (Germanium). Forward "danger" voltage and
// reverse breakdown voltage are both derived/set per material so the
// damage behavior is grounded in the same equation, not scripted.
// =====================================================================
let diodeMaterial = 'SILICON';
let diodeDamaged = false;
let diodeAnimId = null;
let diodeParticles = [];
let diodeLastFrameTime = performance.now();

function openDiodeLab() {
    document.getElementById('diode-vi-modal').classList.remove('hidden');
    callTeacherAssistant('Experiment_Overview', 'V-I Characteristics of a PN Junction Diode');
    requestAnimationFrame(() => { if (typeof initDiodeLab === 'function') initDiodeLab(); });
}

function closeDiodeLab() {
    document.getElementById('diode-vi-modal').classList.add('hidden');
    if (diodeAnimId) { cancelAnimationFrame(diodeAnimId); diodeAnimId = null; }
}

function setDiodeMaterial(mat, btnEl) {
    diodeMaterial = mat;
    document.querySelectorAll('.diode-mat-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
    document.getElementById('diode-vbr-readout').textContent = `${DIODE_MATERIALS[mat].breakdownV.toFixed(1)} V`;
}

function replaceDiode() {
    diodeDamaged = false;
    diodeParticles = [];
    document.getElementById('diode-damage-banner').classList.add('hidden');
    const slider = document.getElementById('diode-voltage-slider');
    if (slider) slider.value = 0;
}

let diodeLabBound = false;

function initDiodeLab() {
    const depletionCanvas = document.getElementById('depletion-canvas');
    const ivCanvas = document.getElementById('diode-iv-canvas');
    const revCanvas = document.getElementById('diode-reverse-canvas');
    const slider = document.getElementById('diode-voltage-slider');
    if (!depletionCanvas || !ivCanvas || !revCanvas || !slider) return;
    const dctx = depletionCanvas.getContext('2d');
    const ictx = ivCanvas.getContext('2d');
    const rctx = revCanvas.getContext('2d');

    if (diodeAnimId) cancelAnimationFrame(diodeAnimId);
    document.getElementById('diode-vbr-readout').textContent = `${DIODE_MATERIALS[diodeMaterial].breakdownV.toFixed(1)} V`;

    function junctionGeometry(V, mat) {
        const w = depletionCanvas.width;
        const m = DIODE_MATERIALS[mat];
        const baseFrac = 0.32;
        let widthFrac;
        if (V < 0) widthFrac = Math.min(0.5, baseFrac + 0.06 * Math.abs(V));
        else widthFrac = Math.max(0.015, baseFrac * (1 - Math.min(1, V / m.knee)));
        const gap = widthFrac * w;
        const centerX = w / 2;
        return { pWidth: centerX - gap / 2, nStart: centerX + gap / 2, gap };
    }

    /** Spawns/moves the animated carrier (or spark/smoke) particles */
    function updateParticles(V, mat, dt) {
        const w = depletionCanvas.width, h = depletionCanvas.height;
        const { pWidth, nStart } = junctionGeometry(V, mat);
        const m = DIODE_MATERIALS[mat];
        const isDamaged = diodeDamaged;
        const isForwardConducting = !isDamaged && V > 0 && V >= m.knee * 0.6;
        const isReverseBroken = !isDamaged && V <= m.breakdownV;
        const speedScale = 40 + Math.min(160, Math.abs(diodeCurrentAmps(V, mat)) * 4000);

        // Spawn
        if (isDamaged) {
            if (Math.random() < 0.6) {
                diodeParticles.push({ type: 'spark', x: w / 2 + (Math.random() - 0.5) * 30, y: h / 2 + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, life: 0.6 + Math.random() * 0.4, age: 0 });
            }
        } else if (isForwardConducting) {
            if (Math.random() < 0.5) diodeParticles.push({ type: 'hole', x: Math.random() * pWidth * 0.9, y: Math.random() * h, vx: speedScale, life: 2, age: 0 });
            if (Math.random() < 0.5) diodeParticles.push({ type: 'electron', x: nStart + Math.random() * (w - nStart) * 0.9, y: Math.random() * h, vx: -speedScale, life: 2, age: 0 });
        } else if (V < 0) {
            // Reverse bias: majority carriers get pulled AWAY from the junction (retreat)
            if (Math.random() < 0.25) diodeParticles.push({ type: 'hole', x: pWidth * 0.6 + Math.random() * pWidth * 0.3, y: Math.random() * h, vx: -20, life: 1.2, age: 0 });
            if (Math.random() < 0.25) diodeParticles.push({ type: 'electron', x: nStart + Math.random() * (w - nStart) * 0.3, y: Math.random() * h, vx: 20, life: 1.2, age: 0 });
            if (isReverseBroken && Math.random() < 0.5) {
                diodeParticles.push({ type: 'spark', x: w / 2 + (Math.random() - 0.5) * 20, y: h / 2 + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, life: 0.4, age: 0 });
            }
        }

        // Move + prune
        diodeParticles.forEach(p => {
            p.x += p.vx * dt;
            if (p.vy) { p.y += p.vy * dt; p.vy += 40 * dt; } // slight gravity for sparks
            p.age += dt;
        });
        diodeParticles = diodeParticles.filter(p => p.age < p.life && p.x > -20 && p.x < w + 20);
    }

    function drawParticles() {
        diodeParticles.forEach(p => {
            const alpha = Math.max(0, 1 - p.age / p.life);
            if (p.type === 'hole') {
                dctx.fillStyle = `rgba(248, 113, 113, ${alpha})`;
                dctx.font = 'bold 12px monospace';
                dctx.fillText('+', p.x, p.y);
            } else if (p.type === 'electron') {
                dctx.fillStyle = `rgba(96, 165, 250, ${alpha})`;
                dctx.font = 'bold 12px monospace';
                dctx.fillText('−', p.x, p.y);
            } else if (p.type === 'spark') {
                dctx.fillStyle = `rgba(251, ${146 + Math.floor(80 * (1 - alpha))}, 60, ${alpha})`;
                dctx.beginPath(); dctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); dctx.fill();
            }
        });
    }

    function drawDepletionRegion(V, mat) {
        const w = depletionCanvas.width, h = depletionCanvas.height;
        dctx.clearRect(0, 0, w, h);
        const m = DIODE_MATERIALS[mat];
        const { pWidth, nStart, gap } = junctionGeometry(V, mat);

        // P-region (left)
        dctx.fillStyle = diodeDamaged ? '#3a1414' : '#4a1f1f';
        dctx.fillRect(0, 0, pWidth, h);
        dctx.fillStyle = '#f87171';
        dctx.font = 'bold 13px monospace';
        dctx.fillText('P', 14, 24);

        // N-region (right)
        dctx.fillStyle = diodeDamaged ? '#141c3a' : '#1f2a4a';
        dctx.fillRect(nStart, 0, w - nStart, h);
        dctx.fillStyle = '#60a5fa';
        dctx.font = 'bold 13px monospace';
        dctx.fillText('N', w - 26, 24);

        // Depletion region (barrier)
        if (gap > 1 && !diodeDamaged) {
            dctx.fillStyle = 'rgba(226, 232, 240, 0.15)';
            dctx.fillRect(pWidth, 0, gap, h);
            dctx.strokeStyle = '#e2e8f0';
            dctx.setLineDash([4, 3]);
            dctx.strokeRect(pWidth, 2, gap, h - 4);
            dctx.setLineDash([]);
        }

        drawParticles();

        if (diodeDamaged) {
            // Crack across the junction + burn scorch + warning text
            dctx.strokeStyle = '#1a1a1a';
            dctx.lineWidth = 3;
            dctx.beginPath();
            dctx.moveTo(w / 2 - 10, 8);
            dctx.lineTo(w / 2 + 8, h * 0.35);
            dctx.lineTo(w / 2 - 12, h * 0.6);
            dctx.lineTo(w / 2 + 14, h - 8);
            dctx.stroke();
            dctx.fillStyle = 'rgba(0,0,0,0.35)';
            dctx.beginPath(); dctx.ellipse(w / 2, h / 2, 45, 30, 0, 0, Math.PI * 2); dctx.fill();
            dctx.fillStyle = '#fca5a5';
            dctx.font = 'bold 13px monospace';
            dctx.textAlign = 'center';
            dctx.fillText('⚠️ DIODE DAMAGED ⚠️', w / 2, h - 12);
            dctx.textAlign = 'left';
        } else if (V >= m.knee * 0.85 && V > 0) {
            dctx.strokeStyle = '#4ade80';
            dctx.lineWidth = 2;
            dctx.beginPath();
            dctx.moveTo(20, h - 20);
            dctx.lineTo(w - 20, h - 20);
            dctx.stroke();
            dctx.beginPath();
            dctx.moveTo(w - 28, h - 26);
            dctx.lineTo(w - 20, h - 20);
            dctx.lineTo(w - 28, h - 14);
            dctx.stroke();
            dctx.fillStyle = '#4ade80';
            dctx.font = 'bold 10px monospace';
            dctx.fillText('CURRENT FLOWING', w / 2 - 55, h - 26);
        }

        const statusEl = document.getElementById('depletion-status');
        if (statusEl) {
            if (diodeDamaged) {
                statusEl.textContent = 'DEVICE FAILED - click Replace Diode above to reset';
                statusEl.style.color = '#f87171';
            } else if (V <= m.breakdownV) {
                statusEl.textContent = 'Reverse Breakdown! - Avalanche current - about to fail';
                statusEl.style.color = '#f87171';
            } else if (V < 0) {
                statusEl.textContent = 'Reverse Biased - Barrier WIDE - Carriers pulled back - Blocked';
                statusEl.style.color = '#f87171';
            } else if (V < m.knee) {
                statusEl.textContent = 'Forward, Below Knee - Barrier Shrinking - Current Extremely Low';
                statusEl.style.color = '#fbbf24';
            } else if (V < m.dangerV) {
                statusEl.textContent = 'Forward, Past Knee - Barrier COLLAPSED - Current Shoots Up!';
                statusEl.style.color = '#4ade80';
            } else {
                statusEl.textContent = 'DANGER - forward current about to exceed safe rating!';
                statusEl.style.color = '#f87171';
            }
        }
    }

    function drawIVCurve(V, mat) {
        const w = ivCanvas.width, h = ivCanvas.height;
        ictx.clearRect(0, 0, w, h);
        const m = DIODE_MATERIALS[mat];

        const vMin = -2, vMax = 1;
        const iMaxMa = DIODE_COMPLIANCE_A * 1000;
        const originX = w * ((0 - vMin) / (vMax - vMin));
        const originY = h * 0.85;

        ictx.strokeStyle = 'rgba(148,163,184,0.15)';
        ictx.lineWidth = 1;
        for (let gx = 0; gx <= w; gx += w / 10) { ictx.beginPath(); ictx.moveTo(gx, 0); ictx.lineTo(gx, h); ictx.stroke(); }
        for (let gy = 0; gy <= h; gy += h / 8) { ictx.beginPath(); ictx.moveTo(0, gy); ictx.lineTo(w, gy); ictx.stroke(); }

        ictx.strokeStyle = 'rgba(226,232,240,0.5)';
        ictx.lineWidth = 1.5;
        ictx.beginPath(); ictx.moveTo(0, originY); ictx.lineTo(w, originY); ictx.stroke();
        ictx.beginPath(); ictx.moveTo(originX, 0); ictx.lineTo(originX, h); ictx.stroke();
        ictx.fillStyle = '#94a3b8';
        ictx.font = '10px monospace';
        ictx.fillText('V', w - 12, originY - 6);
        ictx.fillText('I (mA)', originX + 6, 12);

        ictx.strokeStyle = diodeDamaged ? '#64748b' : m.color;
        ictx.lineWidth = 2;
        ictx.beginPath();
        for (let px = 0; px <= w; px++) {
            const vPoint = vMin + (px / w) * (vMax - vMin);
            const iMa = diodeCurrentAmps(vPoint, mat) * 1000;
            const py = originY - (iMa / iMaxMa) * (h * 0.75);
            if (px === 0) ictx.moveTo(px, py); else ictx.lineTo(px, py);
        }
        ictx.stroke();

        const kneeX = w * ((m.knee - vMin) / (vMax - vMin));
        ictx.strokeStyle = 'rgba(226,232,240,0.3)';
        ictx.setLineDash([3, 3]);
        ictx.beginPath(); ictx.moveTo(kneeX, 0); ictx.lineTo(kneeX, h); ictx.stroke();
        ictx.setLineDash([]);
        ictx.fillStyle = '#94a3b8';
        ictx.fillText(`Vγ=${m.knee}V`, kneeX + 4, h - 6);

        const dotIma = diodeDamaged ? 0 : diodeCurrentAmps(V, mat) * 1000;
        const dotX = w * ((V - vMin) / (vMax - vMin));
        const dotY = originY - (dotIma / iMaxMa) * (h * 0.75);
        const dotColor = diodeDamaged ? '148, 163, 184' : '251, 191, 36';
        const glow = ictx.createRadialGradient(dotX, dotY, 0, dotX, dotY, 10);
        glow.addColorStop(0, `rgba(${dotColor}, 1)`);
        glow.addColorStop(1, `rgba(${dotColor}, 0)`);
        ictx.fillStyle = glow;
        ictx.beginPath(); ictx.arc(dotX, dotY, 10, 0, Math.PI * 2); ictx.fill();
        ictx.fillStyle = `rgb(${dotColor})`;
        ictx.beginPath(); ictx.arc(dotX, dotY, 4, 0, Math.PI * 2); ictx.fill();

        document.getElementById('diode-vd-readout').textContent = `${V.toFixed(2)} V`;
        document.getElementById('diode-id-readout').textContent = diodeDamaged ? 'FAILED' : `${dotIma.toFixed(3)} mA`;
    }

    /** Reverse-bias detail graph: µA scale, shows leakage + breakdown */
    function drawReverseCurve(V, mat) {
        const w = revCanvas.width, h = revCanvas.height;
        rctx.clearRect(0, 0, w, h);
        const m = DIODE_MATERIALS[mat];

        const vMin = m.breakdownV - 0.4, vMax = 0;
        const iMaxUa = 40; // µA scale
        const originX = w * ((0 - vMin) / (vMax - vMin));
        const originY = h * 0.15;

        rctx.strokeStyle = 'rgba(148,163,184,0.15)';
        rctx.lineWidth = 1;
        for (let gx = 0; gx <= w; gx += w / 10) { rctx.beginPath(); rctx.moveTo(gx, 0); rctx.lineTo(gx, h); rctx.stroke(); }
        for (let gy = 0; gy <= h; gy += h / 8) { rctx.beginPath(); rctx.moveTo(0, gy); rctx.lineTo(w, gy); rctx.stroke(); }

        rctx.strokeStyle = 'rgba(226,232,240,0.5)';
        rctx.lineWidth = 1.5;
        rctx.beginPath(); rctx.moveTo(0, originY); rctx.lineTo(w, originY); rctx.stroke();
        rctx.beginPath(); rctx.moveTo(originX, 0); rctx.lineTo(originX, h); rctx.stroke();
        rctx.fillStyle = '#94a3b8';
        rctx.font = '10px monospace';
        rctx.fillText('V (reverse)', 6, 12);
        rctx.fillText('I (µA)', originX + 6, originY - 6);

        rctx.strokeStyle = '#f87171';
        rctx.lineWidth = 2;
        rctx.beginPath();
        for (let px = 0; px <= w; px++) {
            const vPoint = vMin + (px / w) * (vMax - vMin);
            const iUa = diodeReverseCurrentAmps(vPoint, mat) * 1e6;
            const py = originY - (iUa / iMaxUa) * (h * 0.7);
            if (px === 0) rctx.moveTo(px, py); else rctx.lineTo(px, py);
        }
        rctx.stroke();

        const brX = w * ((m.breakdownV - vMin) / (vMax - vMin));
        rctx.strokeStyle = 'rgba(248,113,113,0.4)';
        rctx.setLineDash([3, 3]);
        rctx.beginPath(); rctx.moveTo(brX, 0); rctx.lineTo(brX, h); rctx.stroke();
        rctx.setLineDash([]);
        rctx.fillStyle = '#f87171';
        rctx.fillText(`V(BR)=${m.breakdownV}V`, brX - 45, h - 6);

        const dotUa = diodeReverseCurrentAmps(Math.min(V, 0), mat) * 1e6;
        const dotX = w * ((Math.min(V, 0) - vMin) / (vMax - vMin));
        const dotY = originY - (dotUa / iMaxUa) * (h * 0.7);
        if (V <= 0) {
            const glow = rctx.createRadialGradient(dotX, dotY, 0, dotX, dotY, 8);
            glow.addColorStop(0, 'rgba(248, 113, 113, 1)');
            glow.addColorStop(1, 'rgba(248, 113, 113, 0)');
            rctx.fillStyle = glow;
            rctx.beginPath(); rctx.arc(dotX, dotY, 8, 0, Math.PI * 2); rctx.fill();
        }

        document.getElementById('diode-leak-readout').textContent = `${Math.abs(diodeReverseCurrentAmps(Math.min(V, 0), mat) * 1e6).toFixed(2)} µA`;
    }

    function checkDamage(V, mat) {
        if (diodeDamaged) return;
        const m = DIODE_MATERIALS[mat];
        if (V >= m.dangerV || V <= m.breakdownV) {
            diodeDamaged = true;
            document.getElementById('diode-damage-banner').classList.remove('hidden');
            callFriendAssistant(`The ${m.label} diode was pushed past its safe rating and is now damaged.`, 1);
        }
    }

    function redraw(dt) {
        const V = parseFloat(slider.value);
        document.getElementById('diode-voltage-label').textContent = V.toFixed(2);
        checkDamage(V, diodeMaterial);
        updateParticles(V, diodeMaterial, dt || 0);
        drawDepletionRegion(V, diodeMaterial);
        drawIVCurve(V, diodeMaterial);
        drawReverseCurve(V, diodeMaterial);
    }

    if (!diodeLabBound) {
        diodeLabBound = true;
        slider.addEventListener('input', () => redraw(0));
    }

    diodeLastFrameTime = performance.now();
    function loop(now) {
        const dt = Math.min(0.1, (now - diodeLastFrameTime) / 1000);
        diodeLastFrameTime = now;
        redraw(dt);
        diodeAnimId = requestAnimationFrame(loop);
    }
    diodeAnimId = requestAnimationFrame(loop);
}


// =====================================================================
// BRIDGE RECTIFIER LAB
// Diamond of 4 diodes around a load resistor R_L, fed by a 9V "battery"
// whose polarity across A-B can be flipped. Diagonal diode pairs swap
// which ones conduct, but the current direction through R_L (and its
// polarity) never changes - that's the whole point of the experiment.
//   Normal   (A=+, B=-): D2 (A->P) and D3 (N->B) conduct.
//   Reversed (A=-, B=+): D1 (B->P) and D4 (N->A) conduct.
// Each student can also click a diode to "blow" it open-circuit and
// see the currently-active conduction loop break.
// =====================================================================
const RECT_VIN_DEFAULT = 9.00;
const RECT_VD_DEFAULT = 0.70;
let rectifierVin = RECT_VIN_DEFAULT;   // Volts, editable via slider
let rectifierVd = RECT_VD_DEFAULT;     // Volts, diode forward drop, editable via slider
let rectifierReversed = false;
let rectifierFaults = { D1: false, D2: false, D3: false, D4: false };
let rectTraceStep = 0;           // 0 = not started, 1-4 = current loop-tracer step
let rectAutoAnimateTimer = null; // interval id while auto-animating, else null

function openRectifierLab() {
    document.getElementById('rectifier-lab-modal').classList.remove('hidden');
    callTeacherAssistant('Experiment_Overview', 'Bridge Rectifier - DC Power Supply');
    requestAnimationFrame(() => { if (typeof redrawRectifier === 'function') redrawRectifier(); });
}

function closeRectifierLab() {
    document.getElementById('rectifier-lab-modal').classList.add('hidden');
    if (rectAutoAnimateTimer) {
        clearInterval(rectAutoAnimateTimer);
        rectAutoAnimateTimer = null;
    }
}

function setRectifierVin(val) {
    rectifierVin = parseFloat(val);
    redrawRectifier();
}

function setRectifierVd(val) {
    rectifierVd = parseFloat(val);
    redrawRectifier();
}

function toggleRectifierPolarity() {
    rectifierReversed = !rectifierReversed;
    redrawRectifier();
}

function toggleRectifierFault(id) {
    rectifierFaults[id] = !rectifierFaults[id];
    redrawRectifier();
}

// --- Loop Tracer controls ---
function rectAdvanceTraceStep() {
    rectTraceStep = (rectTraceStep >= 4) ? 1 : rectTraceStep + 1;
    redrawRectifier();
}

function rectStepTrace() {
    if (rectAutoAnimateTimer) {
        clearInterval(rectAutoAnimateTimer);
        rectAutoAnimateTimer = null;
    }
    rectAdvanceTraceStep();
    rectUpdateAutoAnimateBtn();
}

function rectToggleAutoAnimate() {
    if (rectAutoAnimateTimer) {
        clearInterval(rectAutoAnimateTimer);
        rectAutoAnimateTimer = null;
    } else {
        if (rectTraceStep === 0) rectTraceStep = 1;
        redrawRectifier();
        rectAutoAnimateTimer = setInterval(rectAdvanceTraceStep, 1400);
    }
    rectUpdateAutoAnimateBtn();
}

function rectUpdateAutoAnimateBtn() {
    const btn = document.getElementById('rect-auto-animate-btn');
    if (btn) btn.textContent = rectAutoAnimateTimer ? '⏸ Stop Animation' : '▶ Auto-Animate Current';
}

function rectActiveDiodes() {
    return rectifierReversed ? ['D1', 'D4'] : ['D2', 'D3'];
}

function rectComputeVout() {
    const active = rectActiveDiodes();
    const loopBroken = active.some(d => rectifierFaults[d]);
    if (loopBroken) return 0;
    return Math.max(0, rectifierVin - 2 * rectifierVd);
}

// Builds one diode symbol (triangle + cathode bar) as an SVG string,
// oriented from (x1,y1) [anode] to (x2,y2) [cathode], plus an
// invisible fat hit-area line so it's easy to click/tap.
function rectDiodeSVG(id, x1, y1, x2, y2, isOn, isBlown, isHighlighted) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = 22; // half-length of the diode symbol along the wire
    const bx1 = mx - Math.cos(angle) * len, by1 = my - Math.sin(angle) * len; // symbol start (anode side)
    const bx2 = mx + Math.cos(angle) * len, by2 = my + Math.sin(angle) * len; // symbol end (cathode side)
    const perp = angle + Math.PI / 2;
    const halfW = 11;
    const p1x = bx1 + Math.cos(perp) * halfW, p1y = by1 + Math.sin(perp) * halfW;
    const p2x = bx1 - Math.cos(perp) * halfW, p2y = by1 - Math.sin(perp) * halfW;
    const barX1 = bx2 + Math.cos(perp) * halfW, barY1 = by2 + Math.sin(perp) * halfW;
    const barX2 = bx2 - Math.cos(perp) * halfW, barY2 = by2 - Math.sin(perp) * halfW;

    let triFill = '#3a4152', barStroke = '#3a4152', wireStroke = '#3a4152', label = 'OFF';
    if (isBlown) { triFill = '#7f1d1d'; barStroke = '#f87171'; wireStroke = '#7f1d1d'; label = 'BLOWN'; }
    else if (isOn) { triFill = '#166534'; barStroke = '#4ade80'; wireStroke = '#4ade80'; label = 'ON'; }
    else { triFill = '#3a1515'; barStroke = '#f87171'; wireStroke = '#5a2323'; label = 'OFF'; }

    const flowClass = (isOn && !isBlown) ? 'rect-flow-line' : '';
    let extra = '';
    if (isBlown) {
        // Little red X over the symbol to signal open-circuit / burnout
        extra = `<line x1="${mx-9}" y1="${my-9}" x2="${mx+9}" y2="${my+9}" stroke="#f87171" stroke-width="2.5"/>
                  <line x1="${mx-9}" y1="${my+9}" x2="${mx+9}" y2="${my-9}" stroke="#f87171" stroke-width="2.5"/>`;
    } else if (!isOn) {
        // Small "barrier" tick marks either side of the junction = reverse biased / not conducting
        const t1x = mx + Math.cos(perp) * 16, t1y = my + Math.sin(perp) * 16;
        const t2x = mx - Math.cos(perp) * 16, t2y = my - Math.sin(perp) * 16;
        extra = `<line x1="${t1x}" y1="${t1y}" x2="${t2x}" y2="${t2y}" stroke="#64748b" stroke-width="2" stroke-dasharray="3 3"/>`;
    }

    const haloRing = isHighlighted
        ? `<circle cx="${mx}" cy="${my}" r="26" fill="none" stroke="#facc15" stroke-width="3" class="rect-trace-glow"/>`
        : '';

    return `
        <g class="rect-diode-hit" onclick="toggleRectifierFault('${id}')">
            ${haloRing}
            <line x1="${x1}" y1="${y1}" x2="${bx1}" y2="${by1}" class="${flowClass}" stroke="${wireStroke}" stroke-width="3"/>
            <line x1="${bx2}" y1="${by2}" x2="${x2}" y2="${y2}" class="${flowClass}" stroke="${wireStroke}" stroke-width="3"/>
            <polygon class="rect-diode-tri" points="${p1x},${p1y} ${p2x},${p2y} ${bx2},${by2}" fill="${triFill}" stroke="${barStroke}" stroke-width="1.5"/>
            <line class="rect-diode-bar" x1="${barX1}" y1="${barY1}" x2="${barX2}" y2="${barY2}" stroke="${barStroke}" stroke-width="3"/>
            ${extra}
            <text x="${mx}" y="${my - 22}" text-anchor="middle" font-family="Courier New, monospace" font-size="11" font-weight="700" fill="${isBlown ? '#f87171' : (isOn ? '#4ade80' : '#94a3b8')}">${id} ${label}</text>
            <rect x="${mx-20}" y="${my-16}" width="40" height="34" fill="transparent" pointer-events="all"/>
        </g>`;
}

function redrawRectifier() {
    const svg = document.getElementById('rectifier-diagram-svg');
    if (!svg) return;

    // Node positions
    const P = { x: 200, y: 60 };   // top (positive DC rail)
    const N = { x: 200, y: 260 };  // bottom (negative DC rail / return)
    const A = { x: 60, y: 160 };   // left input terminal
    const B = { x: 340, y: 160 };  // right input terminal

    const active = rectActiveDiodes();
    const isOn = id => active.includes(id) && !rectifierFaults[id];

    // Loop-tracer geometry: which node/diode is "entry" (from source +)
    // and which is "exit" (back to source -) depends on polarity.
    const entryNode = rectifierReversed ? 'B' : 'A';
    const exitNode = rectifierReversed ? 'A' : 'B';
    const entryDiode = rectifierReversed ? 'D1' : 'D2';
    const exitDiode = rectifierReversed ? 'D4' : 'D3';
    const step = rectTraceStep;

    const aSideHot = (entryNode === 'A' && step === 1) || (exitNode === 'A' && step === 4);
    const bSideHot = (entryNode === 'B' && step === 1) || (exitNode === 'B' && step === 4);
    const loadHot = (step === 3);
    const aSideColor = aSideHot ? '#facc15' : '#475569';
    const bSideColor = bSideHot ? '#facc15' : '#475569';
    const aSideWidth = aSideHot ? 5 : 3;
    const bSideWidth = bSideHot ? 5 : 3;
    const loadColor = loadHot ? '#facc15' : '#475569';
    const loadWidth = loadHot ? 5 : 3;
    const loadClass = loadHot ? 'rect-trace-glow' : '';
    const aSideClass = aSideHot ? 'rect-trace-glow' : '';
    const bSideClass = bSideHot ? 'rect-trace-glow' : '';

    let svgContent = '';

    // Wires: load branch (P -> right -> resistor -> N) and battery loop (A -> down -> battery -> up -> B)
    svgContent += `
        <line x1="${P.x}" y1="${P.y}" x2="420" y2="${P.y}" class="${loadClass}" stroke="${loadColor}" stroke-width="${loadWidth}"/>
        <line x1="420" y1="${P.y}" x2="420" y2="120" class="${loadClass}" stroke="${loadColor}" stroke-width="${loadWidth}"/>
        <path d="M420,120 L410,130 L430,140 L410,150 L430,160 L410,170 L430,180 L420,190" fill="none" class="${loadClass}" stroke="${loadHot ? '#facc15' : '#e2e8f0'}" stroke-width="2.5"/>
        <line x1="420" y1="190" x2="420" y2="${N.y}" class="${loadClass}" stroke="${loadColor}" stroke-width="${loadWidth}"/>
        <line x1="420" y1="${N.y}" x2="${N.x}" y2="${N.y}" class="${loadClass}" stroke="${loadColor}" stroke-width="${loadWidth}"/>
        <text x="430" y="${P.y-6}" font-family="Courier New, monospace" font-size="13" font-weight="700" fill="#4ade80">+</text>
        <text x="430" y="${N.y+16}" font-family="Courier New, monospace" font-size="13" font-weight="700" fill="#f87171">−</text>
        <text x="435" y="158" font-family="Courier New, monospace" font-size="11" fill="#94a3b8">R_L</text>

        <line x1="${A.x}" y1="${A.y}" x2="${A.x}" y2="340" class="${aSideClass}" stroke="${aSideColor}" stroke-width="${aSideWidth}"/>
        <line x1="${A.x}" y1="340" x2="170" y2="340" class="${aSideClass}" stroke="${aSideColor}" stroke-width="${aSideWidth}"/>
        <line x1="230" y1="340" x2="${B.x}" y2="340" class="${bSideClass}" stroke="${bSideColor}" stroke-width="${bSideWidth}"/>
        <line x1="${B.x}" y1="340" x2="${B.x}" y2="${B.y}" class="${bSideClass}" stroke="${bSideColor}" stroke-width="${bSideWidth}"/>
        <rect x="${rectifierReversed ? 212 : 178}" y="325" width="10" height="30" fill="#e2e8f0"/>
        <rect x="${rectifierReversed ? 178 : 216}" y="330" width="6" height="20" fill="#e2e8f0"/>
        <text x="200" y="375" text-anchor="middle" font-family="Courier New, monospace" font-size="12" font-weight="700" fill="#cbd5e1">${rectifierVin.toFixed(2)}V Source</text>
        <text x="${A.x-16}" y="335" font-family="Courier New, monospace" font-size="14" font-weight="700" fill="${rectifierReversed ? '#f87171' : '#4ade80'}">${rectifierReversed ? '−' : '+'}</text>
        <text x="${B.x+8}" y="335" font-family="Courier New, monospace" font-size="14" font-weight="700" fill="${rectifierReversed ? '#4ade80' : '#f87171'}">${rectifierReversed ? '+' : '−'}</text>

        <circle cx="${P.x}" cy="${P.y}" r="4" fill="#e2e8f0"/>
        <circle cx="${N.x}" cy="${N.y}" r="4" fill="#e2e8f0"/>
        <circle cx="${A.x}" cy="${A.y}" r="4" fill="#e2e8f0"/>
        <circle cx="${B.x}" cy="${B.y}" r="4" fill="#e2e8f0"/>
        <text x="${A.x-30}" y="${A.y+5}" font-family="Courier New, monospace" font-size="12" fill="#94a3b8">A</text>
        <text x="${B.x+16}" y="${B.y+5}" font-family="Courier New, monospace" font-size="12" fill="#94a3b8">B</text>
    `;

    // Four diodes: D2(A->P), D1(B->P), D4(N->A), D3(N->B)
    svgContent += rectDiodeSVG('D2', A.x, A.y, P.x, P.y, isOn('D2'), rectifierFaults.D2, step === 2 && entryDiode === 'D2');
    svgContent += rectDiodeSVG('D1', B.x, B.y, P.x, P.y, isOn('D1'), rectifierFaults.D1, step === 2 && entryDiode === 'D1');
    svgContent += rectDiodeSVG('D4', N.x, N.y, A.x, A.y, isOn('D4'), rectifierFaults.D4, step === 4 && exitDiode === 'D4');
    svgContent += rectDiodeSVG('D3', N.x, N.y, B.x, B.y, isOn('D3'), rectifierFaults.D3, step === 4 && exitDiode === 'D3');

    svg.innerHTML = svgContent;

    // Loop Tracer card: step header, path summary, and equation
    const stepTitles = {
        1: `Anode: Source → Node ${entryNode}`,
        2: `Forward-Biased Diode (${entryDiode})`,
        3: `Down Through Load Resistor`,
        4: `Return to Source (${exitDiode})`
    };
    const tracerStepLabel = document.getElementById('rect-tracer-step-label');
    if (tracerStepLabel) {
        tracerStepLabel.textContent = step === 0 ? 'Not started' : `Step ${step} of 4: ${stepTitles[step]}`;
    }
    const pathSummaryEl = document.getElementById('rect-path-summary');
    if (pathSummaryEl) {
        pathSummaryEl.innerHTML = `(+) Supply ➔ Node ${entryNode} ➔ ${entryDiode} (ON) ➔ Top of R<sub>L</sub> ➔ ${exitDiode} (ON) ➔ (−)`;
    }

    // Readouts - fully measurable: Vin and Vd are live slider inputs,
    // Vout and the formula box recompute automatically on every change.
    const vout = rectComputeVout();
    const vinLabel = document.getElementById('rect-vin-label');
    const vdLabel = document.getElementById('rect-vd-label');
    const vinSlider = document.getElementById('rect-vin-slider');
    const vdSlider = document.getElementById('rect-vd-slider');
    if (vinLabel) vinLabel.textContent = rectifierVin.toFixed(2);
    if (vdLabel) vdLabel.textContent = rectifierVd.toFixed(2);
    if (vinSlider && document.activeElement !== vinSlider) vinSlider.value = rectifierVin;
    if (vdSlider && document.activeElement !== vdSlider) vdSlider.value = rectifierVd;

    document.getElementById('rect-vin-readout').textContent = `${rectifierVin.toFixed(2)} V`;
    document.getElementById('rect-vout-readout').textContent = `${vout.toFixed(2)} V`;

    const formulaBox = document.getElementById('rect-formula-box');
    if (formulaBox) {
        const active = rectActiveDiodes();
        const loopBroken = active.some(d => rectifierFaults[d]);
        if (loopBroken) {
            formulaBox.innerHTML = `V<sub>out</sub> = 0 V &nbsp;(conduction loop broken - a diode in the active pair is blown)`;
        } else {
            formulaBox.innerHTML = `V<sub>out</sub> = V<sub>in</sub> − 2×V<sub>D</sub> = ${rectifierVin.toFixed(2)} − 2×${rectifierVd.toFixed(2)} = <strong>${vout.toFixed(2)} V</strong>`;
        }
    }

    const traceEqEl = document.getElementById('rect-trace-equation');
    if (traceEqEl) {
        const activeNow = rectActiveDiodes();
        const loopBrokenNow = activeNow.some(d => rectifierFaults[d]);
        if (loopBrokenNow) {
            traceEqEl.innerHTML = `V<sub>out</sub> = 0V &nbsp;(loop broken)`;
        } else {
            traceEqEl.innerHTML = `V<sub>out</sub> = V<sub>in</sub> − (V<sub>${entryDiode}</sub> + V<sub>${exitDiode}</sub>) = ${rectifierVin.toFixed(2)}V − ${(2*rectifierVd).toFixed(2)}V = <strong>${vout.toFixed(2)}V</strong>`;
        }
    }

    // Polarity toggle button + status line
    const toggleBtn = document.getElementById('rect-polarity-toggle');
    const statusEl = document.getElementById('rect-polarity-status');
    if (toggleBtn && statusEl) {
        toggleBtn.classList.toggle('reversed', rectifierReversed);
        statusEl.textContent = rectifierReversed
            ? 'Currently: Reversed (A = −, B = +)'
            : 'Currently: Normal (A = +, B = −)';
    }

    // Output polarity line (always the same, unless the loop is broken)
    const outEl = document.getElementById('rect-output-polarity');
    if (outEl) {
        if (vout === 0) {
            outEl.textContent = 'No output - conduction loop is broken (blown diode)';
            outEl.className = 'rect-state-blown';
        } else {
            outEl.textContent = '+ at Top, − at Bottom (unchanged regardless of input polarity)';
            outEl.className = 'rect-state-on';
        }
    }

    // Live conduction table
    const tbody = document.getElementById('rect-conduction-tbody');
    if (tbody) {
        const order = ['D1', 'D2', 'D3', 'D4'];
        tbody.innerHTML = order.map(id => {
            const blown = rectifierFaults[id];
            const on = isOn(id);
            let stateHTML, biasHTML;
            if (blown) {
                stateHTML = `<span class="rect-state-blown">BLOWN</span>`;
                biasHTML = `<span class="rect-state-blown">Open-Circuit</span>`;
            } else if (on) {
                stateHTML = `<span class="rect-state-on">ON</span>`;
                biasHTML = `<span class="rect-state-on">Forward Biased</span>`;
            } else {
                stateHTML = `<span class="rect-state-off">OFF</span>`;
                biasHTML = `<span class="rect-state-off">Reverse Biased</span>`;
            }
            return `<tr><td>${id}</td><td>${stateHTML}</td><td>${biasHTML}</td></tr>`;
        }).join('');
    }
}


// =====================================================================
// BJT COMMON EMITTER AMPLIFIER LAB
// Matches the reference schematic exactly: R1/R2 base divider, RL as
// the sole collector resistor (Vout taken directly off the collector),
// C1 input coupling, RE with C2 bypass in parallel. All four resistors
// and both capacitor toggles are live-editable.
// Defaults per spec: C1=10uF, C2=10uF, R1=20M, R2=10M, RL=2.25k,
// RE=1k, f=50Hz. Amplitude default kept at 10 (the slider's existing
// mV unit) rather than 10V, since 10V into this gain would clip
// catastrophically - 10mV is what actually gives the clean default
// wave that was asked for; flag this to the user in chat if it comes up.
// =====================================================================
// Component names/thresholds for the "only speak up at a real change"
// hint system, matched to the requested explanations for each part.
const CE_HINTS = {
    R1: {
        up: 'Increasing R1 flattens the top of the output wave.',
        down: 'Decreasing R1 flattens the bottom of the output wave.'
    },
    R2: {
        up: 'Increasing R2 flattens the bottom of the output wave.',
        down: 'Decreasing R2 flattens the top of the output wave.'
    },
    RL: {
        up: 'Increasing RL raises gain but risks bottom flattening.',
        down: 'Decreasing RL lowers gain and squashes amplitude.'
    },
    RE: {
        up: 'Increasing RE reduces gain but makes the wave shape more stable.',
        down: 'Decreasing RE boosts gain but causes distortion.'
    },
    C1_UF: {
        up: 'Increasing C1 allows lower frequency waves to pass.',
        down: 'Decreasing C1 blocks low frequencies and shrinks the wave.'
    },
    C2_UF: {
        up: 'Increasing C2 improves low-frequency bass delivery.',
        down: 'Decreasing C2 cuts off bass and weakens the output power.'
    }
};
const CE_HINT_THRESHOLD = 0.4; // 40% deviation from default before a hint appears

let ceBypassOn = true;   // C2
let ceC1On = true;       // C1 (input coupling)
let ceShowIn = true;
let ceShowOut = true;
let ceVinPeak = 0.01;    // volts
let ceAmpAnimId = null;
let ceScopeTimeOffset = 0;
let ceScopeRunning = true;
let ceScopeLastFrame = performance.now();

function ceComputeBias() { return amplifierBias(CE_AMP, ceBypassOn); }
function ceInstantVC(vinInstant, bias) { return amplifierCollector(vinInstant, bias, ceC1On); }

function toggleCeBypass() {
    ceBypassOn = !ceBypassOn;
    const btn = document.getElementById('ce-bypass-toggle');
    btn.textContent = ceBypassOn ? 'ON' : 'OFF';
    btn.classList.toggle('cro-run-active', ceBypassOn);
    ceDrawSchematic();
}

function toggleC1() {
    ceC1On = !ceC1On;
    const btn = document.getElementById('ce-c1-toggle');
    btn.textContent = ceC1On ? 'ON' : 'OFF';
    btn.classList.toggle('cro-run-active', ceC1On);
    ceDrawSchematic();
}

function toggleCEScopeRun() {
    ceScopeRunning = !ceScopeRunning;
    const btn = document.getElementById('ce-scope-run-toggle');
    btn.textContent = ceScopeRunning ? '⏸ STOP' : '▶ RUN';
    btn.classList.toggle('cro-run-active', ceScopeRunning);
}

function toggleCEShowIn() {
    ceShowIn = !ceShowIn;
    document.getElementById('ce-show-in-toggle').classList.toggle('active', ceShowIn);
}

function toggleCEShowOut() {
    ceShowOut = !ceShowOut;
    document.getElementById('ce-show-out-toggle').classList.toggle('active', ceShowOut);
}

function ceStepResistor(name, dir) {
    const step = CE_STEPS[name] * dir;
    const [min, max] = CE_LIMITS[name];
    CE_AMP[name] = Math.max(min, Math.min(max, CE_AMP[name] + step));
    ceUpdateComponentLabels();
    ceUpdateHints();
    ceDrawSchematic();
}

function ceResetDefaults() {
    Object.assign(CE_AMP, CE_DEFAULTS);
    ceUpdateComponentLabels();
    ceUpdateHints();
    ceDrawSchematic();
}

function ceFormatOhms(v) {
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)} MΩ`;
    if (v >= 1000) return `${(v / 1000).toFixed(2)} kΩ`;
    return `${v.toFixed(0)} Ω`;
}

function ceUpdateComponentLabels() {
    document.getElementById('ce-r1-value').textContent = ceFormatOhms(CE_AMP.R1);
    document.getElementById('ce-r2-value').textContent = ceFormatOhms(CE_AMP.R2);
    document.getElementById('ce-rl-value').textContent = ceFormatOhms(CE_AMP.RL);
    document.getElementById('ce-re-value').textContent = ceFormatOhms(CE_AMP.RE);
    document.getElementById('ce-c1-value').textContent = `${CE_AMP.C1_UF} µF`;
    document.getElementById('ce-c2-value').textContent = `${CE_AMP.C2_UF} µF`;
}

/** Only surfaces an explanation once a component has genuinely moved
 *  (>=40% from its default value) - small nudges stay quiet. */
function ceUpdateHints() {
    const panel = document.getElementById('ce-hints-panel');
    const list = document.getElementById('ce-hints-list');
    const active = [];
    Object.keys(CE_HINTS).forEach(name => {
        const def = CE_DEFAULTS[name];
        const cur = CE_AMP[name];
        const deviation = (cur - def) / def;
        if (Math.abs(deviation) >= CE_HINT_THRESHOLD) {
            active.push(CE_HINTS[name][deviation > 0 ? 'up' : 'down']);
        }
    });
    if (active.length === 0) {
        panel.classList.add('hidden');
        list.innerHTML = '';
    } else {
        panel.classList.remove('hidden');
        list.innerHTML = active.map(h => `<li>${h}</li>`).join('');
    }
}

function openCEAmpLab() {
    document.getElementById('ce-amp-modal').classList.remove('hidden');
    callTeacherAssistant('Experiment_Overview', 'BJT Common Emitter Amplifier');
    requestAnimationFrame(() => { if (typeof initCEAmpLab === 'function') initCEAmpLab(); });
}

function closeCEAmpLab() {
    document.getElementById('ce-amp-modal').classList.add('hidden');
    if (ceAmpAnimId) { cancelAnimationFrame(ceAmpAnimId); ceAmpAnimId = null; }
}

/** Renders the schematic to match the reference circuit exactly: R1
 *  (top-left, base divider), RL (top-right, sole collector resistor,
 *  Vout taken directly off the collector), C1 + Vin source (far
 *  left), R2 (base-to-ground), RE + C2 (emitter-to-ground), plus the
 *  I_C R_L and V_CE current/voltage annotations shown in the diagram. */
function ceDrawSchematic() {
    const svg = document.getElementById('ce-schematic-svg');
    if (!svg) return;
    const wireColor = '#94a3b8';
    const c1Color = ceC1On ? '#60a5fa' : '#475569';
    const c1Dash = ceC1On ? '' : 'stroke-dasharray="4,3"';
    const c2Color = ceBypassOn ? '#4ade80' : '#475569';
    const c2Dash = ceBypassOn ? '' : 'stroke-dasharray="4,3"';
    svg.innerHTML = `
        <rect x="0" y="0" width="400" height="380" fill="#111318"/>

        <!-- +Vcc rail -->
        <text x="290" y="18" fill="#fbbf24" font-family="monospace" font-size="12" font-weight="bold">+Vcc</text>
        <circle cx="330" cy="14" r="3" fill="#fbbf24"/>
        <line x1="90" y1="30" x2="330" y2="30" stroke="${wireColor}" stroke-width="2"/>
        <line x1="330" y1="14" x2="330" y2="30" stroke="${wireColor}" stroke-width="2"/>

        <!-- R1 (top-left, base divider) -->
        <line x1="90" y1="30" x2="90" y2="55" stroke="${wireColor}" stroke-width="2"/>
        <rect x="78" y="55" width="24" height="55" rx="4" fill="#e8c496" stroke="#a9865a"/>
        <text x="18" y="88" fill="#e5e7eb" font-family="monospace" font-size="12">R1</text>
        <text x="4" y="102" fill="#94a3b8" font-family="monospace" font-size="9">${ceFormatOhms(CE_AMP.R1)}</text>
        <line x1="90" y1="110" x2="90" y2="170" stroke="${wireColor}" stroke-width="2"/>

        <!-- RL (top-right, sole collector resistor) -->
        <line x1="240" y1="30" x2="240" y2="55" stroke="${wireColor}" stroke-width="2"/>
        <rect x="228" y="55" width="24" height="55" rx="4" fill="#e8c496" stroke="#a9865a"/>
        <text x="256" y="66" fill="#f87171" font-family="monospace" font-size="12">RL</text>
        <text x="256" y="80" fill="#94a3b8" font-family="monospace" font-size="9">${ceFormatOhms(CE_AMP.RL)}</text>
        <line x1="240" y1="110" x2="240" y2="160" stroke="${wireColor}" stroke-width="2"/>
        <text x="256" y="98" fill="#fbbf24" font-family="monospace" font-size="9">I_C</text>

        <!-- I_C R_L annotation (far right, matches reference image) -->
        <line x1="380" y1="30" x2="380" y2="95" stroke="#fbbf24" stroke-width="1.5"/>
        <polygon points="376,90 380,98 384,90" fill="#fbbf24"/>
        <text x="356" y="65" fill="#fbbf24" font-family="monospace" font-size="9" transform="rotate(-90 356 65)">I_C R_L</text>

        <!-- V_CE annotation spanning collector to emitter (far right) -->
        <line x1="360" y1="160" x2="360" y2="290" stroke="#c084fc" stroke-width="1.5"/>
        <polygon points="356,166 360,158 364,166" fill="#c084fc"/>
        <polygon points="356,284 360,292 364,284" fill="#c084fc"/>
        <text x="368" y="228" fill="#c084fc" font-family="monospace" font-size="10" font-weight="bold">V_CE</text>

        <!-- Vout tap directly off the collector node -->
        <circle cx="240" cy="160" r="3" fill="#4ade80"/>
        <line x1="240" y1="160" x2="330" y2="160" stroke="${wireColor}" stroke-width="2"/>
        <circle cx="335" cy="160" r="4" fill="none" stroke="#4ade80" stroke-width="2"/>
        <text x="292" y="150" fill="#86efac" font-family="monospace" font-size="12" font-weight="bold">Vout</text>

        <!-- Vin source + C1 -->
        <circle cx="30" cy="200" r="16" fill="none" stroke="#60a5fa" stroke-width="1.5"/>
        <path d="M 22 200 Q 26 192 30 200 T 38 200" fill="none" stroke="#60a5fa" stroke-width="1.5"/>
        <text x="4" y="228" fill="#93c5fd" font-family="monospace" font-size="11">Vin</text>
        <line x1="30" y1="184" x2="30" y2="170" stroke="${wireColor}" stroke-width="2"/>
        <line x1="30" y1="170" x2="55" y2="170" stroke="${wireColor}" stroke-width="2"/>
        <line x1="55" y1="158" x2="55" y2="182" stroke="${c1Color}" stroke-width="3" ${c1Dash}/>
        <line x1="63" y1="158" x2="63" y2="182" stroke="${c1Color}" stroke-width="3" ${c1Dash}/>
        <text x="42" y="150" fill="${c1Color}" font-family="monospace" font-size="10" font-weight="bold">C1 ${ceC1On ? '' : '(OFF)'}</text>
        <line x1="63" y1="170" x2="90" y2="170" stroke="${wireColor}" stroke-width="2"/>
        <text x="70" y="192" fill="#94a3b8" font-family="monospace" font-size="10">I_B →</text>

        <!-- Transistor -->
        <circle cx="140" cy="185" r="34" fill="none" stroke="#e5e7eb" stroke-width="1.5"/>
        <text x="146" y="191" fill="#e5e7eb" font-family="monospace" font-size="13" font-weight="bold">Q1</text>
        <text x="132" y="229" fill="#94a3b8" font-family="monospace" font-size="10">NPN</text>
        <line x1="90" y1="170" x2="125" y2="170" stroke="${wireColor}" stroke-width="2"/>
        <line x1="125" y1="170" x2="155" y2="155" stroke="#e5e7eb" stroke-width="2"/>
        <line x1="125" y1="200" x2="155" y2="215" stroke="#e5e7eb" stroke-width="2"/>
        <polygon points="155,215 147,208 155,203" fill="#e5e7eb"/>
        <line x1="155" y1="155" x2="240" y2="155" stroke="${wireColor}" stroke-width="2"/>
        <line x1="240" y1="155" x2="240" y2="160" stroke="${wireColor}" stroke-width="2"/>

        <!-- R2 (base to ground) -->
        <line x1="90" y1="170" x2="90" y2="185" stroke="${wireColor}" stroke-width="2"/>
        <rect x="78" y="185" width="24" height="55" rx="4" fill="#e8c496" stroke="#a9865a"/>
        <text x="18" y="218" fill="#e5e7eb" font-family="monospace" font-size="12">R2</text>
        <text x="4" y="232" fill="#94a3b8" font-family="monospace" font-size="9">${ceFormatOhms(CE_AMP.R2)}</text>
        <text x="4" y="180" fill="#94a3b8" font-family="monospace" font-size="10">V_B ↑</text>
        <line x1="90" y1="240" x2="90" y2="330" stroke="${wireColor}" stroke-width="2"/>

        <!-- Emitter down to RE -->
        <line x1="155" y1="215" x2="155" y2="245" stroke="${wireColor}" stroke-width="2"/>
        <text x="162" y="235" fill="#94a3b8" font-family="monospace" font-size="10">I_E ↓</text>
        <rect x="143" y="245" width="24" height="50" rx="4" fill="#e8c496" stroke="#a9865a"/>
        <text x="172" y="270" fill="#e5e7eb" font-family="monospace" font-size="12">RE</text>
        <text x="172" y="284" fill="#94a3b8" font-family="monospace" font-size="9">${ceFormatOhms(CE_AMP.RE)}</text>
        <line x1="155" y1="295" x2="155" y2="330" stroke="${wireColor}" stroke-width="2"/>

        <!-- C2 bypass cap: clickable, in parallel with RE -->
        <g style="cursor:pointer" onclick="toggleCeBypass()">
            <line x1="155" y1="270" x2="210" y2="270" stroke="${c2Color}" stroke-width="2" ${c2Dash}/>
            <line x1="210" y1="258" x2="210" y2="282" stroke="${c2Color}" stroke-width="3"/>
            <line x1="218" y1="258" x2="218" y2="282" stroke="${c2Color}" stroke-width="3"/>
            <line x1="218" y1="270" x2="218" y2="330" stroke="${c2Color}" stroke-width="2" ${c2Dash}/>
            <text x="185" y="252" fill="${c2Color}" font-family="monospace" font-size="11" font-weight="bold">C2 ${ceBypassOn ? '' : '(OFF)'}</text>
        </g>

        <!-- Ground rail + 0V label -->
        <line x1="90" y1="330" x2="330" y2="330" stroke="${wireColor}" stroke-width="2"/>
        <line x1="145" y1="336" x2="165" y2="336" stroke="${wireColor}" stroke-width="2"/>
        <line x1="149" y1="341" x2="161" y2="341" stroke="${wireColor}" stroke-width="2"/>
        <line x1="153" y1="346" x2="157" y2="346" stroke="${wireColor}" stroke-width="2"/>
        <circle cx="330" cy="330" r="3" fill="#94a3b8"/>
        <text x="340" y="335" fill="#94a3b8" font-family="monospace" font-size="12" font-weight="bold">0V</text>
    `;
}

/** Single combined waveform panel: Vin and Vout overlaid on the same
 *  plot, each auto-scaled to its OWN observed peak-to-peak amplitude
 *  (with headroom) every frame - so both traces always read as full,
 *  clear waves regardless of the huge gain between them, and when the
 *  output genuinely clips against the VCC/VCE(sat) rails, the flat
 *  top/bottom shows through naturally since that IS the real peak. */
function ceDrawScope(dt) {
    const canvas = document.getElementById('ce-scope-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const bias = ceComputeBias();
    const periodMs = 1000 / CE_AMP.FREQ;
    const totalTimeMs = periodMs * 3;
    if (ceScopeRunning) ceScopeTimeOffset += dt * 1000;

    // Grid + center line
    ctx.strokeStyle = 'rgba(148,163,184,0.15)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= w; gx += w / 10) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    for (let gy = 0; gy <= h; gy += h / 8) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
    const midY = h / 2;
    ctx.strokeStyle = 'rgba(226,232,240,0.3)';
    ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();

    // First pass: sample both signals to find this frame's actual peaks
    const N = w; // one sample per pixel column
    const vinSamples = new Array(N + 1);
    const voutSamples = new Array(N + 1);
    let vinMin = Infinity, vinMax = -Infinity, voutMin = Infinity, voutMax = -Infinity;
    for (let px = 0; px <= N; px++) {
        const tMs = ceScopeTimeOffset + (px / N) * totalTimeMs;
        const phase = tMs / periodMs;
        const vin = ceVinPeak * Math.sin(2 * Math.PI * phase);
        const vc = ceInstantVC(vin, bias);
        const voutAc = vc - bias.VC_dc;
        vinSamples[px] = vin; voutSamples[px] = voutAc;
        vinMin = Math.min(vinMin, vin); vinMax = Math.max(vinMax, vin);
        voutMin = Math.min(voutMin, voutAc); voutMax = Math.max(voutMax, voutAc);
    }
    // Auto-scale each trace to its own peak, with headroom, and a floor
    // so a near-zero signal (e.g. C1 off) doesn't divide by ~0.
    const vinScale = Math.max(Math.max(Math.abs(vinMin), Math.abs(vinMax)) * 1.3, 0.02);
    const voutScale = Math.max(Math.max(Math.abs(voutMin), Math.abs(voutMax)) * 1.25, 0.3);

    if (ceShowIn) {
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let px = 0; px <= N; px++) {
            const py = midY - (vinSamples[px] / vinScale) * (h * 0.42);
            if (px === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
    }
    if (ceShowOut) {
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let px = 0; px <= N; px++) {
            const py = midY - (voutSamples[px] / voutScale) * (h * 0.42);
            if (px === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
    }

    ctx.font = 'bold 10px monospace';
    if (ceShowIn) { ctx.fillStyle = '#60a5fa'; ctx.fillText('IN (Vin)', 8, 14); }
    if (ceShowOut) { ctx.fillStyle = '#4ade80'; ctx.fillText('OUT (Vo)', 8, 28); }
    ctx.fillStyle = ceScopeRunning ? '#4ade80' : '#f87171';
    ctx.fillText(ceScopeRunning ? '● LIVE' : '■ STOPPED', w - 70, 14);

    const clippingTop = (bias.VC_dc + voutMax) >= CE_AMP.VCC - 0.05;
    const clippingBottom = (bias.VC_dc + voutMin) <= CE_AMP.VCE_SAT + 0.05;
    document.getElementById('ce-overdrive-warning').classList.toggle('hidden', !(clippingTop || clippingBottom));

    return { bias, vinPp: (vinMax - vinMin) * 1000, voutPp: voutMax - voutMin, voutMin, voutMax };
}

function ceUpdateReadouts(scopeResult) {
    const { bias } = scopeResult;
    // Live DC bias gauge: marker = resting collector voltage, band = actual swing
    const pct = v => Math.max(0, Math.min(100, (v / CE_AMP.VCC) * 100));
    const marker = document.getElementById('ce-bias-marker');
    const swing = document.getElementById('ce-bias-swing');
    const readout = document.getElementById('ce-bias-readout');
    if (marker && swing && readout) {
        marker.style.left = `calc(${pct(bias.VC_dc)}% - 3px)`;
        const lo = pct(bias.VC_dc + scopeResult.voutMin);
        const hi = pct(bias.VC_dc + scopeResult.voutMax);
        swing.style.left = `${lo}%`;
        swing.style.width = `${Math.max(1, hi - lo)}%`;
        readout.textContent = `${bias.VC_dc.toFixed(2)} V`;
    }
    document.getElementById('ce-av-readout').textContent = bias.Av.toFixed(1);
    document.getElementById('ce-re-readout').textContent = `${bias.re.toFixed(1)} Ω`;
    document.getElementById('ce-vb-readout').textContent = `${bias.VB.toFixed(2)} V`;
    document.getElementById('ce-ve-readout').textContent = `${bias.VE.toFixed(2)} V`;
    document.getElementById('ce-ie-readout').textContent = `${(bias.IE * 1000).toFixed(2)} mA`;
    document.getElementById('ce-ic-readout').textContent = `${(bias.IC * 1000).toFixed(2)} mA`;
    document.getElementById('ce-vce-readout').textContent = `${bias.VCE.toFixed(2)} V`;
    document.getElementById('ce-formula-readout').innerHTML = ceBypassOn
        ? 'A<sub>v</sub>=-R<sub>L</sub>/r<sub>e</sub>'
        : 'A<sub>v</sub>=-R<sub>L</sub>/(r<sub>e</sub>+R<sub>E</sub>)';

    const av = Math.abs(bias.Av);
    const powerGain = av * CE_AMP.BETA;
    document.getElementById('ce-av-badge').textContent = `${bias.Av.toFixed(1)}×`;
    document.getElementById('ce-beta-badge').textContent = `${CE_AMP.BETA}×`;
    document.getElementById('ce-power-badge').textContent = `${powerGain.toFixed(0)}×`;
}

let ceLabBound = false;

function initCEAmpLab() {
    const vinSlider = document.getElementById('ce-vin-slider');
    const freqSlider = document.getElementById('ce-freq-slider');
    if (!vinSlider || !freqSlider) return;
    if (ceAmpAnimId) cancelAnimationFrame(ceAmpAnimId);

    ceUpdateComponentLabels();
    ceUpdateHints();
    ceDrawSchematic();

    if (!ceLabBound) {
        ceLabBound = true;
        vinSlider.addEventListener('input', () => {
            ceVinPeak = parseFloat(vinSlider.value) / 1000; // mV -> V
            document.getElementById('ce-vin-label').textContent = vinSlider.value;
        });
        freqSlider.addEventListener('input', () => {
            CE_AMP.FREQ = parseFloat(freqSlider.value);
            document.getElementById('ce-freq-label').textContent = freqSlider.value;
        });
    } else {
        // Re-sync sliders/labels to current defaults on reopen
        vinSlider.value = ceVinPeak * 1000;
        document.getElementById('ce-vin-label').textContent = vinSlider.value;
        freqSlider.value = CE_AMP.FREQ;
        document.getElementById('ce-freq-label').textContent = CE_AMP.FREQ;
    }

    ceScopeLastFrame = performance.now();
    function loop(now) {
        const dt = Math.min(0.1, (now - ceScopeLastFrame) / 1000);
        ceScopeLastFrame = now;
        const result = ceDrawScope(dt);
        if (result) ceUpdateReadouts(result);
        ceAmpAnimId = requestAnimationFrame(loop);
    }
    ceAmpAnimId = requestAnimationFrame(loop);
}

// --- SIDEBAR TOGGLE LOGIC ---
function toggleExp1Sidebar() {
    const sidebar = document.getElementById('exp1-sidebar');
    if (sidebar) {
        sidebar.classList.toggle('collapsed');
    }
}

function showExp1Tab(tabName, btnElement) {
    const sections = document.querySelectorAll('.component-section');
    sections.forEach(div => {
        div.classList.add('hidden');
        if (div.id === 'tab-workplace') div.classList.remove('flex', 'flex-col'); 
    });

    const targetTab = document.getElementById('tab-' + tabName);
    if(targetTab) targetTab.classList.remove('hidden');
    
    const testBenchPanel = document.getElementById('workplace-panel');
    const mainAnchor = document.getElementById('main-canvas-anchor');
    const modalAnchor = document.getElementById('modal-canvas-anchor');
    const canvasContainer = document.getElementById('canvas-container');

    if (tabName === 'workplace') {
        targetTab.classList.add('flex', 'flex-col');
        testBenchPanel.classList.add('hidden'); // Hide fixed right panel
        
        // TELEPORT CANVAS TO MODAL
        if (modalAnchor && canvasContainer) {
            modalAnchor.appendChild(canvasContainer);
            canvasContainer.className = "w-full h-full absolute inset-0 bg-[#F8F8FF]"; // Fit modal
            resizeCanvas();
        }
    } else {
        testBenchPanel.classList.remove('hidden'); // Show fixed right panel
        
        // TELEPORT CANVAS BACK TO MAIN SCREEN
        if (mainAnchor && canvasContainer) {
            mainAnchor.appendChild(canvasContainer);
            canvasContainer.className = "w-full overflow-hidden rounded-xl shadow-2xl border-4 border-slate-300 bg-[#F8F8FF]";
            resizeCanvas();
        }
        
        // Load Test Bench Tools
        if (tabName === 'resistor') loadWorkplace('RESISTOR');
        else if (tabName === 'capacitor') loadWorkplace('CAPACITOR');
        else if (tabName === 'switch') loadWorkplace('SWITCH');
        else if (tabName === 'semicon') loadWorkplace('DIODE');
        else if (tabName === 'inductor') {
            document.getElementById('bench-content').innerHTML = '<p class="text-gray-400 text-center mt-10 text-sm">No advanced testing required for ideal inductors.</p>';
        }
    }

    const buttons = document.querySelectorAll('.exp1-sidebar button');
    buttons.forEach(btn => btn.classList.remove('active-tab'));
    btnElement.classList.add('active-tab');
}     // --- X-RAY & WORKSPACE LOGIC ---

/** Updates the width of the top image based on slider position */
function updateXray(slider, wrapperId) {
    const wrapper = document.getElementById(wrapperId);
    const topLayer = wrapper.querySelector('.xray-real');
    // Change width to reveal/hide the layer
    topLayer.style.width = slider.value + "%";
}

/** Toggles the calculator/workspace visibility */
function toggleWorkspace(workspaceId) {
    const ws = document.getElementById(workspaceId);
    
    if (ws.classList.contains('hidden')) {
        ws.classList.remove('hidden');
        // Optional: Tell AI we opened it
        callFriendAssistant("User opened the Calculator Workspace.", 1);
    } else {
        ws.classList.add('hidden');
    }
}

// --- WORKPLACE / TEST BENCH LOGIC ---

// Configuration for Resistor Colors
const COLOR_CODES = {
    'black': { val: 0, hex: '#000000', text:'white' },
    'brown': { val: 1, hex: '#8B4513', text:'white' },
    'red':   { val: 2, hex: '#EF4444', text:'white' },
    'orange':{ val: 3, hex: '#F97316', text:'black' },
    'yellow':{ val: 4, hex: '#EAB308', text:'black' },
    'green': { val: 5, hex: '#22C55E', text:'black' },
    'blue':  { val: 6, hex: '#3B82F6', text:'white' },
    'violet':{ val: 7, hex: '#8B5CF6', text:'white' },
    'gray':  { val: 8, hex: '#64748B', text:'white' },
    'white': { val: 9, hex: '#FFFFFF', text:'black' }
};

function generateOptions(selected) {
    return Object.keys(COLOR_CODES).map(color => 
        `<option value="${color}" ${color === selected ? 'selected' : ''}>${color.toUpperCase()}</option>`
    ).join('');
}

// Loads the specific calculator into the right panel
// Loads the specific calculator into the right panel
// Loads the specific calculator into the right panel
// Loads the specific calculator into the right panel and opens the Assistant in the center
       // Loads the specific calculator into the right panel
// Loads the specific calculator into the right panel
function loadWorkplace(type) {
    const bench = document.getElementById('bench-content');
    
    if (type === 'RESISTOR') {
        bench.innerHTML = `
            <div class="digital-screen">
                <span class="text-xs text-gray-500 block">MEASURED VALUE:</span>
                <span id="calc-result" class="text-3xl font-mono text-green-400 drop-shadow-md">1.00 kΩ</span>
            </div>

            <div class="ws-resistor mb-6 mt-4">
                <div class="ws-lead" style="position:absolute; width:100%; height:4px; background:#94a3b8; z-index:0;"></div>
                <div class="ws-band" id="band1" style="background:#8B4513; z-index:1; width:20px;"></div>
                <div class="ws-band" id="band2" style="background:#000000; z-index:1; width:20px;"></div>
                <div class="ws-band" id="band3" style="background:#EF4444; z-index:1; width:20px;"></div>
                <div class="ws-band" style="background:#EAB308; z-index:1; width:20px;"></div>
            </div>

            <div class="space-y-4">
                <div>
                    <label class="text-xs text-gray-400 uppercase font-bold">Band 1 (Digit)</label>
                    <select onchange="updateResistorCalc()" id="sel-b1" class="w-full bg-slate-700 border border-slate-600 rounded p-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none">
                        ${generateOptions('brown')}
                    </select>
                </div>
                <div>
                    <label class="text-xs text-gray-400 uppercase font-bold">Band 2 (Digit)</label>
                    <select onchange="updateResistorCalc()" id="sel-b2" class="w-full bg-slate-700 border border-slate-600 rounded p-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none">
                        ${generateOptions('black')}
                    </select>
                </div>
                <div>
                    <label class="text-xs text-gray-400 uppercase font-bold">Band 3 (Multiplier)</label>
                    <select onchange="updateResistorCalc()" id="sel-b3" class="w-full bg-slate-700 border border-slate-600 rounded p-2 text-sm text-white focus:ring-2 focus:ring-blue-500 outline-none">
                        ${generateOptions('red')}
                    </select>
                </div>
            </div>
        `;
        updateResistorCalc(); // Calculate initial value
    }

    else if (type === 'CAPACITOR') {
        bench.innerHTML = `
            <div class="digital-screen">
                <span class="text-xs text-gray-500 block">CAPACITANCE VALUE:</span>
                <span id="calc-result" class="text-3xl font-mono text-yellow-400">0.1 µF</span>
            </div>
            <div class="bg-slate-700 p-4 rounded text-center mb-4">
                <p class="text-sm font-bold mb-2 text-white">Enter 3-Digit Ceramic Code</p>
                <input type="number" id="cap-code-input" value="104" max="999" class="w-full text-center text-2xl p-2 rounded text-slate-900 font-mono" oninput="updateCapCalc()">
            </div>
            <p class="text-xs text-gray-400">1st & 2nd digits = Base Value. 3rd digit = Multiplier (Zeros in pF).</p>
        `;
        
        window.updateCapCalc = function() {
            let code = document.getElementById('cap-code-input').value.toString();
            if(code.length !== 3) {
                document.getElementById('calc-result').innerText = "ERROR";
                return;
            }
            let base = parseInt(code.substring(0,2));
            let mult = Math.pow(10, parseInt(code[2]));
            let pF = base * mult;
            
            let out = pF + " pF";
            if(pF >= 1000000) out = (pF / 1000000) + " µF";
            else if(pF >= 1000) out = (pF / 1000) + " nF";
            
            document.getElementById('calc-result').innerText = out;
        };
    }

    else if (type === 'SWITCH') {
        bench.innerHTML = `
            <div class="digital-screen">
                <span class="text-xs text-gray-500 block">CONTINUITY TESTER:</span>
                <span id="calc-result" class="text-3xl font-mono text-red-500">OPEN (∞ Ω)</span>
            </div>
            <button id="bench-switch-btn" onclick="toggleBenchSwitch()" class="w-full h-32 bg-red-600 rounded-lg border-b-8 border-red-800 text-white font-bold text-2xl shadow-xl active:border-b-0 active:translate-y-2 transition-all">
                SWITCH OFF
            </button>
        `;
        
        window.toggleBenchSwitch = function() {
            const btn = document.getElementById('bench-switch-btn');
            const screen = document.getElementById('calc-result');
            if (btn.innerText.includes('OFF')) {
                btn.innerText = 'SWITCH ON';
                btn.className = 'w-full h-32 bg-green-500 rounded-lg border-b-4 border-green-700 text-white font-bold text-2xl shadow-inner mt-2';
                screen.innerText = 'CLOSED (0 Ω)';
                screen.className = 'text-3xl font-mono text-green-400';
            } else {
                btn.innerText = 'SWITCH OFF';
                btn.className = 'w-full h-32 bg-red-600 rounded-lg border-b-8 border-red-800 text-white font-bold text-2xl shadow-xl transition-all';
                screen.innerText = 'OPEN (∞ Ω)';
                screen.className = 'text-3xl font-mono text-red-500';
            }
        };
    }

    else if (type === 'DIODE') {
        bench.innerHTML = `
            <div class="digital-screen">
                <span class="text-xs text-gray-500 block">AMMETER READING:</span>
                <span id="calc-result" class="text-3xl font-mono text-red-500">0.00 mA</span>
            </div>
            <div class="flex justify-between gap-2 mb-4">
                <button onclick="setDiodeBias('forward')" class="w-1/2 bg-slate-700 hover:bg-slate-600 p-2 rounded border border-slate-500 font-bold text-sm text-green-400">Forward Bias (+ to Anode)</button>
                <button onclick="setDiodeBias('reverse')" class="w-1/2 bg-slate-700 hover:bg-slate-600 p-2 rounded border border-slate-500 font-bold text-sm text-red-400">Reverse Bias (- to Cathode)</button>
            </div>
            <div id="diode-graphic" class="w-full h-16 bg-slate-800 rounded flex items-center justify-center border border-slate-600 relative overflow-hidden">
                <span class="text-slate-400">Select Biasing</span>
            </div>
        `;
        
        window.setDiodeBias = function(bias) {
            const screen = document.getElementById('calc-result');
            const graphic = document.getElementById('diode-graphic');
            if (bias === 'forward') {
                screen.innerText = '15.2 mA';
                screen.className = 'text-3xl font-mono text-green-400';
                graphic.innerHTML = `<div class="absolute w-full h-full bg-green-900/30"></div><span class="z-10 font-bold text-green-400">CURRENT FLOWING ➔</span>`;
            } else {
                screen.innerText = '0.00 mA';
                screen.className = 'text-3xl font-mono text-red-500';
                graphic.innerHTML = `<div class="absolute w-full h-full bg-red-900/30"></div><span class="z-10 font-bold text-red-400">BLOCKED |✖</span>`;
            }
        }
    }
}
function updateResistorCalc() {
    const b1 = document.getElementById('sel-b1').value;
    const b2 = document.getElementById('sel-b2').value;
    const b3 = document.getElementById('sel-b3').value;

    // 1. Update the visual bands on the resistor image
    document.getElementById('band1').style.background = COLOR_CODES[b1].hex;
    document.getElementById('band2').style.background = COLOR_CODES[b2].hex;
    document.getElementById('band3').style.background = COLOR_CODES[b3].hex;

    // 2. Calculate the math
    const digit = (COLOR_CODES[b1].val * 10) + COLOR_CODES[b2].val;
    const multiplier = Math.pow(10, COLOR_CODES[b3].val);
    let totalOhms = digit * multiplier;

    // 3. Format the text output (kΩ, MΩ)
    let output = totalOhms + " Ω";
    if (totalOhms >= 1000000) output = (totalOhms / 1000000).toFixed(2) + " MΩ";
    else if (totalOhms >= 1000) output = (totalOhms / 1000).toFixed(2) + " kΩ";
    // Make sure numbers below 1000 also look clean
    else output = totalOhms.toFixed(0) + " Ω"; 

    // Inject into the digital screen
    const resultScreen = document.getElementById('calc-result');
    if(resultScreen) {
        resultScreen.innerText = output;
        resultScreen.className = "text-3xl font-mono text-green-400 drop-shadow-md"; // Ensure green glowing text
    }
}
// --- COMPONENT ASSISTANT LOGIC ---

// 1. Define Manual Data (The "Source of Truth")
// 1. Define Manual Data (The "Source of Truth")
const MANUAL_DATA = {
    'resistor': `
        <p class="font-bold text-primary-blue mb-1">📘 Lab Manual Data:</p>
        <p>A passive component that limits current flow. It converts electrical energy into heat.</p>
        <ul class="list-disc pl-4 mt-2">
            <li><strong>Function:</strong> Voltage division, current limiting.</li>
            <li><strong>Unit:</strong> Ohm (Ω)</li>
            <li><strong>Failure Mode:</strong> Burns out (Open circuit).</li>
        </ul>`,
    'capacitor': `
        <p class="font-bold text-primary-blue mb-1">📘 Lab Manual Data:</p>
        <p>Stores electrical energy in an electric field. Blocks DC, passes AC.</p>
        <ul class="list-disc pl-4 mt-2">
            <li><strong>Function:</strong> Filtering, timing, decoupling.</li>
            <li><strong>Unit:</strong> Farad (F). Usually µF, nF, pF.</li>
            <li><strong>Warning:</strong> Electrolytics are polarized (+/-).</li>
        </ul>`,
    'inductor': `
        <p class="font-bold text-primary-blue mb-1">📘 Lab Manual Data:</p>
        <p>Stores energy in a magnetic field when current flows through it. Opposes changes in current.</p>
        <ul class="list-disc pl-4 mt-2">
            <li><strong>Function:</strong> Chokes, transformers, RF tuning.</li>
            <li><strong>Unit:</strong> Henry (H).</li>
        </ul>`,
    'switch': `
        <p class="font-bold text-primary-blue mb-1">📘 Lab Manual Data:</p>
        <p>Electromechanical device used to interrupt or divert electric current.</p>
        <ul class="list-disc pl-4 mt-2">
            <li><strong>State 1:</strong> Closed (0 Ω resistance).</li>
            <li><strong>State 2:</strong> Open (Infinite resistance).</li>
        </ul>`,
    'diode': `
        <p class="font-bold text-primary-blue mb-1">📘 Lab Manual Data:</p>
        <p>A semiconductor that allows current to flow in only ONE direction.</p>
        <ul class="list-disc pl-4 mt-2">
            <li><strong>Forward Bias:</strong> Conducts current (needs ~0.7V).</li>
            <li><strong>Reverse Bias:</strong> Blocks current completely.</li>
            <li><strong>Marker:</strong> Silver stripe indicates Cathode (-).</li>
        </ul>`
};

// Important: Auto-load default text into all boxes on startup and add 'Enter' key listeners
window.addEventListener('DOMContentLoaded', () => {
    Object.keys(MANUAL_DATA).forEach(compKey => {
        resetComponentInfo(compKey);
        
        // Add Enter key listener to each component's specific input box
        const inputField = document.getElementById(`query-${compKey}`);
        if (inputField) {
            inputField.addEventListener('keypress', function (e) {
                if (e.key === 'Enter') {
                    askComponentAssistant(compKey);
                }
            });
        }
    });
});

// 2. Function to handle queries
async function askComponentAssistant(compKey) {
    const inputField = document.getElementById(`query-${compKey}`);
    const outputArea = document.getElementById(`info-${compKey}`);
    const userQuery = inputField.value.trim();

    if (!userQuery) {
        // If empty, restore default manual data
        outputArea.innerHTML = MANUAL_DATA[compKey];
        return;
    }

    const question = document.createElement('p');
    question.className = 'text-gray-500 italic mb-2';
    question.textContent = 'You asked: ' + userQuery;
    const answer = document.createElement('p');
    answer.className = 'text-slate-800 font-semibold';
    answer.textContent = 'Thinking...';
    outputArea.replaceChildren(question, answer);
    inputField.value = '';

    // System prompt for this specific context
    const systemPrompt = `You are a helpful lab assistant. The user is studying the ${compKey}. 
    Answer their question briefly (max 2 sentences). 
    Use information relevant to a physics lab manual. 
    Do NOT mention that you are an AI.`;

    // Call API
    const response = await genericAPICaller(systemPrompt, { contents: [{ parts: [{ text: userQuery }] }] }, null, null);
    
    if (!answer.isConnected) return;
    if (!response || response === 'API_ERROR') {
        answer.textContent = 'Could not connect to the assistant.';
        return;
    }
    answer.textContent = response;
    const resetButton = document.createElement('button');
    resetButton.className = 'mt-3 text-xs text-blue-500 underline';
    resetButton.textContent = 'Show Manual Data';
    resetButton.addEventListener('click', () => resetComponentInfo(compKey));
    outputArea.appendChild(resetButton);
    speakText(response);
}

// 3. Reset function
function resetComponentInfo(compKey) {
    const outputArea = document.getElementById(`info-${compKey}`);
    if(outputArea && MANUAL_DATA[compKey]) {
        outputArea.innerHTML = MANUAL_DATA[compKey];
    }
}



// --- MODAL LAB PARTNER LOGIC ---

// Allows the system to push messages to the Lab Partner automatically
function callModalFriend(message) {
    const outputArea = document.getElementById('modal-friend-response');
    if(outputArea) {
        appendChatMessage('modal-friend-response', 'Partner: ' + message);
        outputArea.scrollTop = outputArea.scrollHeight;
        if (typeof speakText === 'function') speakText(message);
    }
}

// Allows the user to ask the Lab Partner questions
async function askModalFriend() {
    const inputField = document.getElementById('modal-friend-query');
    const outputArea = document.getElementById('modal-friend-response');
    const userQuery = inputField.value.trim();

    if (!userQuery) return;

    appendChatMessage('modal-friend-response', 'You: ' + userQuery);
    const thinking = document.createElement('p');
    thinking.className = 'text-green-600 text-xs italic ml-2';
    thinking.textContent = 'Partner is thinking...';
    outputArea.appendChild(thinking);
    inputField.value = '';

    const systemPrompt = `You are a friendly 'Lab Partner'. The user is inside the Practical Testing Workspace analyzing components. Give short, direct, and encouraging answers to help them. Max 2-3 sentences. Do not mention you are an AI.`;

    const response = await genericAPICaller(systemPrompt, { contents: [{ parts: [{ text: userQuery }] }] }, null, null);
    
    thinking.remove();
    if (response && response !== 'API_ERROR') {
        appendChatMessage('modal-friend-response', 'Partner: ' + response);
        speakText(response);
    } else {
        appendChatMessage('modal-friend-response', 'Could not connect to the assistant.', 'text-red-500');
    }
    outputArea.scrollTop = outputArea.scrollHeight;
}

// Allow "Enter" key to send message in the Lab Partner tab
document.addEventListener('DOMContentLoaded', () => {
    const friendInput = document.getElementById('modal-friend-query');
    if(friendInput) {
        friendInput.addEventListener('keypress', function (e) {
            if (e.key === 'Enter') askModalFriend();
        });
    }
});

// --- PRACTICAL SANDBOX LOGIC ---

// Adds a visual component to the Sandbox grid
function addSandboxItem(name, icon) {
    const sandbox = document.getElementById('mini-sandbox-area');
    
    // Remove the placeholder text if it's the first item
    const placeholder = document.getElementById('sandbox-placeholder');
    if (placeholder) placeholder.remove();

    // Create a physical "block" for the component
    const item = document.createElement('div');
    item.className = "bg-white border-2 border-slate-400 rounded-lg p-2 flex flex-col items-center justify-center shadow-md cursor-pointer hover:border-blue-500 hover:scale-105 transition-all transform";
    item.style.width = "80px";
    item.style.height = "80px";
    item.title = "Click to remove";
    
    // Add the icon and name
    const glyph = document.createElement('span');
    glyph.className = 'text-3xl mb-1';
    glyph.textContent = icon;
    const label = document.createElement('span');
    label.className = 'text-[10px] font-bold text-slate-600 uppercase text-center';
    label.textContent = name;
    item.append(glyph, label);
    
    // Allow user to remove the item by clicking it
    item.onclick = function() {
        this.remove();
        callModalFriend(`Removed ${name} from the sandbox.`);
    };

    // Add to the grid!
    sandbox.appendChild(item);
    
    // Tell the AI Lab Partner what we just did!
    callModalFriend(`Added a ${name} to your sandbox! Click on it in the grid if you want to remove it.`);
}

// Clears the entire Sandbox grid
function clearSandbox() {
    const sandbox = document.getElementById('mini-sandbox-area');
    
    // Reset to the empty placeholder state
    sandbox.innerHTML = `
        <p id="sandbox-placeholder" class="text-slate-400 font-bold text-xl pointer-events-none opacity-50 z-0 select-none text-center absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full">
            Sandbox Active <br>
            <span class="text-sm font-normal">Click components on the left to place them here!</span>
        </p>
    `;
    
    callModalFriend("Sandbox cleared. Ready to start building a new circuit from scratch!");
}

       // --- SANDBOX COMPONENT PLACEMENT & DELETION ---
window.startPlacing = function(type) {
    window.isDeleteMode = false; // Turn off delete mode if selecting a tool
    if (type === 'Wire') {
        placingComponent = null; 
        document.body.style.cursor = 'default';
        showCustomAlert("To connect components, click the red node on the first component, then click the node on the second.");
        return;
    }
    if (ComponentTypes[type]) {
        placingComponent = { ...ComponentTypes[type], type, model: ComponentTypes[type].state?.model };
        if(type === 'Switch') placingComponent.state = { state: 'open' };
        if(type === 'Multimeter') placingComponent.state = { mode: 'None', reading: 0 };
        if(type === 'LED') placingComponent.state = { state: 'off' };
    }
    document.body.style.cursor = 'crosshair';
    hideComponentEditor();
    if(typeof callModalFriend === 'function') callModalFriend(`Click anywhere on the grid to place the ${type}.`);
};

window.activateDeleteTool = function() {
    placingComponent = null;
    connectingNode = null;
    window.isDeleteMode = true; // Turn ON delete mode
    document.body.style.cursor = 'crosshair';
    showCustomAlert("Delete Tool Active: Click on any component or wire on the canvas to delete it.");
    if(typeof callModalFriend === 'function') callModalFriend("Delete mode active! Click anything on the canvas to instantly remove it.");
};
