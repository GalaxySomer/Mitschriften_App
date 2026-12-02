"use strict";

/* ================= AVR-Simulator (ATmega328P, Kern: avr8js) ================= */
const AvrSim = (() => {
  const A = () => window.AVR8;
  const PORTS = { B: [0x23, 8], C: [0x26, 7], D: [0x29, 8] };
  const ARDUINO = { D: ["D0 (RX)", "D1 (TX)", "D2 (INT0)", "D3 (INT1)", "D4", "D5", "D6", "D7"], B: ["D8", "D9", "D10", "D11", "D12", "D13 (LED L)", "", ""], C: ["A0", "A1", "A2", "A3", "A4 (SDA)", "A5 (SCL)", "RESET"] };
  const isCall = w => (w & 0xF000) === 0xD000 || (w & 0xFE0E) === 0x940E || w === 0x9509;
  const isRet = w => w === 0x9508 || w === 0x9518;
  const twoWord = w => (w & 0xFE0E) === 0x940C || (w & 0xFE0E) === 0x940E || (w & 0xFE0F) === 0x9000 || (w & 0xFE0F) === 0x9200;

  function create(prog, opts) {
    opts = opts || {};
    const X = A();
    const freq = opts.freq || 16e6;
    const flash = new Uint16Array(0x4000);
    flash.set(prog.flash);
    const cpu = new X.CPU(flash, 2048);
    const ports = { B: new X.AVRIOPort(cpu, X.portBConfig), C: new X.AVRIOPort(cpu, X.portCConfig), D: new X.AVRIOPort(cpu, X.portDConfig) };
    const clock = new X.AVRClock(cpu, freq, X.clockConfig);
    const timers = [new X.AVRTimer(cpu, X.timer0Config), new X.AVRTimer(cpu, X.timer1Config), new X.AVRTimer(cpu, X.timer2Config)];
    const usart = new X.AVRUSART(cpu, X.usart0Config, freq);
    const adc = new X.AVRADC(cpu, X.adcConfig);
    const eeBack = new X.EEPROMMemoryBackend(1024);
    eeBack.memory.set(prog.eeprom);
    const eeprom = new X.AVREEPROM(cpu, eeBack, X.eepromConfig);
    let spi = null, wdt = null;
    try { spi = new X.AVRSPI(cpu, X.spiConfig, freq); spi.onTransfer = () => 0xFF; } catch (e) {}
    try { wdt = new X.AVRWatchdog(cpu, X.watchdogConfig, clock); } catch (e) {}
    for (let i = 0; i < 8; i++) adc.channelValues[i] = 0;
    const S = {
      cpu, ports, timers, usart, adc, eeprom: eeBack.memory, freq, prog,
      serial: [], rxQueue: [], pinLog: [], inputs: { B: {}, C: {}, D: {} },
      lastOpcode: 0, halted: "", ended: false, stopwatch: 0, maxStackDepth: 0
    };
    const enc = new TextDecoder("latin1");
    usart.onByteTransmit = b => { S.serial.push(b); if (S.serial.length > 200000) S.serial.splice(0, 100000); if (S.onSerial) S.onSerial(b); };
    // Pin-Verlauf mitschreiben (für die Ausgabe und die Anzeige)
    Object.entries(ports).forEach(([n, p]) => p.addListener((v, old) => {
      const ch = v ^ old;
      for (let b = 0; b < 8; b++) if (ch & (1 << b)) { S.pinLog.push({ t: cpu.cycles, pin: "P" + n + b, v: (v >> b) & 1 }); }
      if (S.pinLog.length > 5000) S.pinLog.splice(0, 2500);
    }));
    S.serialText = () => enc.decode(new Uint8Array(S.serial));
    S.sendSerial = text => { for (const ch of String(text)) S.rxQueue.push(ch.charCodeAt(0) & 0xFF); };
    S.setInput = (port, bit, val) => {               // val: true/false = Taster/Pegel, null = offen (Pull-up gilt)
      S.inputs[port][bit] = val;
      const p = ports[port];
      if (val == null) { const pull = (cpu.data[PORTS[port][0] + 2] >> bit) & 1; p.setPin(bit, !!pull); }
      else p.setPin(bit, !!val);
    };
    // offene Eingänge mit Pull-up lesen 1, sonst 0
    function syncFloating() {
      Object.keys(ports).forEach(n => {
        const port = cpu.data[PORTS[n][0] + 2];
        for (let b = 0; b < PORTS[n][1]; b++) if (S.inputs[n][b] == null) {
          const want = !!((port >> b) & 1), cur = !!((cpu.data[PORTS[n][0]] >> b) & 1), ddr = (cpu.data[PORTS[n][0] + 1] >> b) & 1;
          if (!ddr && want !== cur) ports[n].setPin(b, want);
        }
      });
    }
    let lastPortSig = -1;
    S.step = () => {
      const pc = cpu.pc, op = cpu.progMem[pc];
      if (op === 0x9598) { cpu.pc++; cpu.cycles++; S.halted = "break"; return "break"; }
      S.lastOpcode = op;
      X.avrInstruction(cpu);
      cpu.tick();
      const sig = cpu.data[0x25] | cpu.data[0x28] << 8 | cpu.data[0x2B] << 16;
      if (sig !== lastPortSig) { lastPortSig = sig; syncFloating(); }
      if (S.rxQueue.length && usart.rxEnable && !usart.rxBusy && !(cpu.data[0xC0] & 0x80)) usart.writeByte(S.rxQueue.shift());
      const d = 0x8FF - cpu.SP; if (d > S.maxStackDepth) S.maxStackDepth = d;
      return "";
    };
    S.reset = () => {
      cpu.reset(); usart.reset && usart.reset(); S.serial.length = 0; S.pinLog.length = 0; S.halted = ""; S.stopwatch = 0; S.maxStackDepth = 0;
      Object.keys(ports).forEach(n => Object.entries(S.inputs[n]).forEach(([b, v]) => { if (v != null) ports[n].setPin(+b, !!v); }));
      syncFloating();
    };
    S.op = a => cpu.progMem[a];
    S.isCall = () => isCall(cpu.progMem[cpu.pc]);
    S.nextAddr = () => cpu.pc + (twoWord(cpu.progMem[cpu.pc]) ? 2 : 1);
    // Ende erkannt? (Endlosschleife auf sich selbst ohne Interrupts, BREAK, leerer Flash)
    S.endReason = () => {
      const pc = cpu.pc, op = cpu.progMem[pc];
      if (pc >= prog.maxAddr || !prog.used[pc]) return "pc";
      if (op === 0xCFFF && !cpu.interruptsEnabled) return "loop";
      if ((op & 0xFE0E) === 0x940C && (cpu.progMem[pc + 1] === pc) && !cpu.interruptsEnabled) return "loop";
      return "";
    };
    S.syncFloating = syncFloating;
    syncFloating();
    return S;
  }
  return { create, isCall, isRet, twoWord, PORTS, ARDUINO };
})();
