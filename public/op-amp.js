'use strict';

const scope = document.getElementById('op-amp-trace');
const scopeContext = scope.getContext('2d');
const mode = document.getElementById('op-amp-mode');
const inputResistance = document.getElementById('op-amp-rin');
const feedbackResistance = document.getElementById('op-amp-rf');
const inputAmplitude = document.getElementById('op-amp-vin');

function drawOpAmp() {
    const inverting = mode.value === 'inverting';
    document.getElementById('op-amp-wiring').textContent = inverting
        ? 'Connect Vin through Rin to the − input. Connect Rf from output to the − input and ground the + input.'
        : 'Connect Vin to the + input. Connect Rin from the − input to ground, and Rf from output to the − input.';
    const readout = document.getElementById('op-amp-result');
    const { width, height } = scope;
    scopeContext.clearRect(0, 0, width, height);
    if ([inputResistance, feedbackResistance, inputAmplitude].some(input =>
        !input.validity.valid || !Number.isFinite(input.valueAsNumber))) {
        readout.textContent = 'Enter values within the indicated ranges.';
        return;
    }

    const ratio = feedbackResistance.valueAsNumber / inputResistance.valueAsNumber;
    const gain = inverting ? -ratio : 1 + ratio;
    const peak = inputAmplitude.valueAsNumber;
    const swing = 12;
    const idealPeak = Math.abs(gain) * peak;
    const outputPeak = Math.min(idealPeak, swing);
    readout.textContent = 'Gain ' + gain.toFixed(2) + ' V/V · Output ' + outputPeak.toFixed(2) + ' V peak' +
        (idealPeak > swing ? ' · Clipping' : '');

    const scale = (height - 32) / (2 * swing);
    function horizontalLine(volts, color) {
        const y = height / 2 - volts * scale;
        scopeContext.strokeStyle = color;
        scopeContext.beginPath();
        scopeContext.moveTo(0, y);
        scopeContext.lineTo(width, y);
        scopeContext.stroke();
    }
    horizontalLine(0, '#64748b');
    horizontalLine(swing, '#475569');
    horizontalLine(-swing, '#475569');

    function trace(color, voltageAt) {
        scopeContext.strokeStyle = color;
        scopeContext.lineWidth = 2;
        scopeContext.beginPath();
        for (let x = 0; x <= width; x++) {
            const input = peak * Math.sin(4 * Math.PI * x / width);
            const y = height / 2 - voltageAt(input) * scale;
            if (x === 0) scopeContext.moveTo(x, y);
            else scopeContext.lineTo(x, y);
        }
        scopeContext.stroke();
    }
    trace('#60a5fa', input => input);
    trace('#4ade80', input => Math.max(-swing, Math.min(swing, input * gain)));
}

for (const control of [mode, inputResistance, feedbackResistance, inputAmplitude]) {
    control.addEventListener('input', drawOpAmp);
}
drawOpAmp();
