"use strict";

/* ================= AVR-Assembler (ATmega328P, Syntax wie Microchip Studio / AVRASM2) ================= */
const AvrAsm = (() => {
  /* ---------- eingebaute Namen aus m328pdef.inc ---------- */
  const DEF = {};
  const put = (o, base) => Object.entries(o).forEach(([k, v]) => { DEF[k.toUpperCase()] = v + (base || 0); });
  // I/O-Register (I/O-Adresse für IN/OUT/SBI/CBI)
  const ioA = {}, ioM = {};
  put(Object.assign(ioA, { PINB: 3, DDRB: 4, PORTB: 5, PINC: 6, DDRC: 7, PORTC: 8, PIND: 9, DDRD: 10, PORTD: 11, TIFR0: 0x15, TIFR1: 0x16, TIFR2: 0x17,
    PCIFR: 0x1B, EIFR: 0x1C, EIMSK: 0x1D, GPIOR0: 0x1E, EECR: 0x1F, EEDR: 0x20, EEARL: 0x21, EEAR: 0x21, EEARH: 0x22, GTCCR: 0x23,
    TCCR0A: 0x24, TCCR0B: 0x25, TCNT0: 0x26, OCR0A: 0x27, OCR0B: 0x28, GPIOR1: 0x2A, GPIOR2: 0x2B, SPCR: 0x2C, SPSR: 0x2D, SPDR: 0x2E,
    ACSR: 0x30, SMCR: 0x33, MCUSR: 0x34, MCUCR: 0x35, SPMCSR: 0x37, SPL: 0x3D, SPH: 0x3E, SREG: 0x3F }));
  // erweiterte I/O-Register (nur mit LDS/STS)
  put(Object.assign(ioM, { WDTCSR: 0x60, CLKPR: 0x61, PRR: 0x64, OSCCAL: 0x66, PCICR: 0x68, EICRA: 0x69, PCMSK0: 0x6B, PCMSK1: 0x6C, PCMSK2: 0x6D,
    TIMSK0: 0x6E, TIMSK1: 0x6F, TIMSK2: 0x70, ADCL: 0x78, ADC: 0x78, ADCW: 0x78, ADCH: 0x79, ADCSRA: 0x7A, ADCSRB: 0x7B, ADMUX: 0x7C,
    DIDR0: 0x7E, DIDR1: 0x7F, TCCR1A: 0x80, TCCR1B: 0x81, TCCR1C: 0x82, TCNT1L: 0x84, TCNT1: 0x84, TCNT1H: 0x85, ICR1L: 0x86, ICR1: 0x86,
    ICR1H: 0x87, OCR1AL: 0x88, OCR1A: 0x88, OCR1AH: 0x89, OCR1BL: 0x8A, OCR1B: 0x8A, OCR1BH: 0x8B, TCCR2A: 0xB0, TCCR2B: 0xB1,
    TCNT2: 0xB2, OCR2A: 0xB3, OCR2B: 0xB4, ASSR: 0xB6, TWBR: 0xB8, TWSR: 0xB9, TWAR: 0xBA, TWDR: 0xBB, TWCR: 0xBC, TWAMR: 0xBD,
    UCSR0A: 0xC0, UCSR0B: 0xC1, UCSR0C: 0xC2, UBRR0L: 0xC4, UBRR0: 0xC4, UBRR0H: 0xC5, UDR0: 0xC6 }));
  const bits = (names, from) => names.split(" ").forEach((n, i) => { if (n !== "-") DEF[n.toUpperCase()] = i + (from || 0); });
  for (let i = 0; i < 8; i++) { ["PB", "PORTB", "DDB", "PINB", "PD", "PORTD", "DDD", "PIND", "PCINT"].forEach(p => DEF[p + i] = i); if (i < 7) ["PC", "PORTC", "DDC", "PINC"].forEach(p => DEF[p + i] = i); }
  for (let i = 8; i < 15; i++) DEF["PCINT" + i] = i - 8;
  for (let i = 16; i < 24; i++) DEF["PCINT" + i] = i - 16;
  bits("TOV0 OCF0A OCF0B"); bits("TOV1 OCF1A OCF1B - - ICF1"); bits("TOV2 OCF2A OCF2B"); bits("PCIF0 PCIF1 PCIF2"); bits("INTF0 INTF1");
  bits("INT0 INT1"); bits("EERE EEPE EEMPE EERIE EEPM0 EEPM1"); DEF.EEWE = 1; DEF.EEMWE = 2; bits("PSRSYNC PSRASY - - - - - TSM");
  bits("WGM00 WGM01 - - COM0B0 COM0B1 COM0A0 COM0A1"); bits("CS00 CS01 CS02 WGM02 - - FOC0B FOC0A"); bits("TOIE0 OCIE0A OCIE0B");
  bits("TOIE1 OCIE1A OCIE1B - - ICIE1"); bits("TOIE2 OCIE2A OCIE2B"); bits("WGM10 WGM11 - - COM1B0 COM1B1 COM1A0 COM1A1");
  bits("CS10 CS11 CS12 WGM12 WGM13 - ICES1 ICNC1"); bits("- - - - - - FOC1B FOC1A"); bits("WGM20 WGM21 - - COM2B0 COM2B1 COM2A0 COM2A1");
  bits("CS20 CS21 CS22 WGM22 - - FOC2B FOC2A"); bits("SPR0 SPR1 CPHA CPOL MSTR DORD SPE SPIE"); bits("SPI2X - - - - - WCOL SPIF");
  bits("ACIS0 ACIS1 ACIC ACIE ACI ACO ACBG ACD"); bits("SE SM0 SM1 SM2"); bits("PORF EXTRF BORF WDRF"); bits("IVCE IVSEL - - PUD BODSE BODS");
  bits("SPMEN PGERS PGWRT BLBSET RWWSRE - RWWSB SPMIE"); DEF.SELFPRGEN = 0; bits("WDP0 WDP1 WDP2 WDE WDCE WDP3 WDIE WDIF");
  bits("CLKPS0 CLKPS1 CLKPS2 CLKPS3 - - - CLKPCE"); bits("PCIE0 PCIE1 PCIE2"); bits("ISC00 ISC01 ISC10 ISC11");
  bits("ADPS0 ADPS1 ADPS2 ADIE ADIF ADATE ADSC ADEN"); bits("ADTS0 ADTS1 ADTS2 - - - ACME"); bits("MUX0 MUX1 MUX2 MUX3 - ADLAR REFS0 REFS1");
  bits("ADC0D ADC1D ADC2D ADC3D ADC4D ADC5D"); bits("MPCM0 U2X0 UPE0 DOR0 FE0 UDRE0 TXC0 RXC0"); bits("TXB80 RXB80 UCSZ02 TXEN0 RXEN0 UDRIE0 TXCIE0 RXCIE0");
  bits("UCPOL0 UCSZ00 UCSZ01 USBS0 UPM00 UPM01 UMSEL00 UMSEL01"); bits("TWIE - TWEN TWWC TWSTO TWSTA TWEA TWINT");
  bits("SREG_C SREG_Z SREG_N SREG_V SREG_S SREG_H SREG_T SREG_I"); bits("PRADC PRUSART0 PRSPI PRTIM1 - PRTIM0 PRTIM2 PRTWI");
  put({ RAMEND: 0x8FF, RAMSTART: 0x100, SRAM_START: 0x100, SRAM_SIZE: 2048, FLASHEND: 0x3FFF, E2END: 0x3FF, EEPROMEND: 0x3FF, E2SIZE: 1024,
    PAGESIZE: 64, INT_VECTORS_SIZE: 52, IOEND: 0x3F, SIGNATURE_000: 0x1E, SIGNATURE_001: 0x95, SIGNATURE_002: 0x0F });
  // Interrupt-Vektoren (Wortadressen)
  ("INT0addr INT1addr PCI0addr PCI1addr PCI2addr WDTaddr OC2Aaddr OC2Baddr OVF2addr ICP1addr OC1Aaddr OC1Baddr OVF1addr OC0Aaddr OC0Baddr " +
   "OVF0addr SPIaddr URXCaddr UDREaddr UTXCaddr ADCCaddr ERDYaddr ACIaddr TWIaddr SPMRaddr").split(" ").forEach((n, i) => { DEF[n.toUpperCase()] = 2 + 2 * i; });
  const VEC_NAMES = ["RESET", "INT0", "INT1", "PCINT0", "PCINT1", "PCINT2", "WDT", "TIMER2_COMPA", "TIMER2_COMPB", "TIMER2_OVF", "TIMER1_CAPT",
    "TIMER1_COMPA", "TIMER1_COMPB", "TIMER1_OVF", "TIMER0_COMPA", "TIMER0_COMPB", "TIMER0_OVF", "SPI_STC", "USART_RX", "USART_UDRE", "USART_TX",
    "ADC", "EE_READY", "ANALOG_COMP", "TWI", "SPM_READY"];
  const REG_ALIAS = { XL: 26, XH: 27, YL: 28, YH: 29, ZL: 30, ZH: 31 };
  // Namen der I/O-Register nach Datenadresse (für die Anzeige im Simulator)
  const IO_NAMES = {}, ALIAS16 = /^(EEAR|ADC|ADCW|TCNT1|ICR1|OCR1A|OCR1B|UBRR0)$/;
  Object.entries(ioA).forEach(([k, v]) => { if (!ALIAS16.test(k)) IO_NAMES[v + 0x20] = k; });
  Object.entries(ioM).forEach(([k, v]) => { if (!ALIAS16.test(k)) IO_NAMES[v] = k; });
  /* ---------- Befehle: Format, Opcode ---------- */
  const T = {};
  const add = (fmt, list) => list.split(" ").forEach(x => { const [n, op] = x.split(":"); T[n] = { fmt, op: op ? parseInt(op, 16) : 0 }; });
  add("dr", "add:0C00 adc:1C00 sub:1800 sbc:0800 and:2000 or:2800 eor:2400 cp:1400 cpc:0400 cpse:1000 mov:2C00 mul:9C00");
  add("dd", "lsl:0C00 rol:1C00 tst:2000 clr:2400");
  add("hK", "ldi:E000 subi:5000 sbci:4000 andi:7000 ori:6000 sbr:6000 cpi:3000");
  add("hKc", "cbr:7000"); add("ser", "ser:EF0F");
  add("d", "com:9400 neg:9401 swap:9402 inc:9403 asr:9405 lsr:9406 ror:9407 dec:940A push:920F pop:900F");
  add("wK", "adiw:9600 sbiw:9700"); add("movw", "movw:0100");
  add("mh", "muls:0200"); add("mq", "mulsu:0300 fmul:0308 fmuls:0380 fmulsu:0388");
  add("rel12", "rjmp:C000 rcall:D000"); add("abs22", "jmp:940C call:940E");
  add("sk", "brbs:F000 brbc:F400");
  add("lds", "lds:9000"); add("sts", "sts:9200"); add("in", "in:B000"); add("out", "out:B800");
  add("ioB", "sbi:9A00 cbi:9800 sbic:9900 sbis:9B00"); add("rb", "sbrc:FC00 sbrs:FE00 bst:FA00 bld:F800");
  add("s", "bset:9408 bclr:9488");
  add("none", "nop:0000 ret:9508 reti:9518 sleep:9588 break:9598 wdr:95A8 ijmp:9409 icall:9509 spm:95E8 " +
    "sec:9408 sez:9418 sen:9428 sev:9438 ses:9448 seh:9458 set:9468 sei:9478 clc:9488 clz:9498 cln:94A8 clv:94B8 cls:94C8 clh:94D8 clt:94E8 cli:94F8");
  add("lpm", "lpm:95C8"); add("ld", "ld:0"); add("st", "st:0"); add("ldd", "ldd:0"); add("std", "std:0");
  const BR = { breq: [0xF000, 1], brne: [0xF400, 1], brcs: [0xF000, 0], brlo: [0xF000, 0], brcc: [0xF400, 0], brsh: [0xF400, 0], brmi: [0xF000, 2],
    brpl: [0xF400, 2], brvs: [0xF000, 3], brvc: [0xF400, 3], brlt: [0xF000, 4], brge: [0xF400, 4], brhs: [0xF000, 5], brhc: [0xF400, 5],
    brts: [0xF000, 6], brtc: [0xF400, 6], brie: [0xF000, 7], brid: [0xF400, 7] };
  Object.entries(BR).forEach(([n, [op, s]]) => T[n] = { fmt: "rel7", op, s });
  const TWO = new Set(["jmp", "call", "lds", "sts"]);
  const MNEMONICS = Object.keys(T).sort();

  /* ---------- Befehlshilfe (kurz, deutsch) ---------- */
  const F = "ITHSVNZC";
  const DOC = {
    add: ["Rd, Rr", "Addieren", "Rd ← Rd + Rr", "HSVNZC", "1"], adc: ["Rd, Rr", "Addieren mit Übertrag", "Rd ← Rd + Rr + C", "HSVNZC", "1"],
    adiw: ["Rd, K", "Konstante zu Registerpaar addieren (r24, r26, r28, r30; K 0–63)", "Rd+1:Rd ← Rd+1:Rd + K", "SVNZC", "2"],
    sub: ["Rd, Rr", "Subtrahieren", "Rd ← Rd − Rr", "HSVNZC", "1"], subi: ["Rd, K", "Konstante subtrahieren (r16–r31)", "Rd ← Rd − K", "HSVNZC", "1"],
    sbc: ["Rd, Rr", "Subtrahieren mit Übertrag", "Rd ← Rd − Rr − C", "HSVNZC", "1"], sbci: ["Rd, K", "Konstante mit Übertrag subtrahieren (r16–r31)", "Rd ← Rd − K − C", "HSVNZC", "1"],
    sbiw: ["Rd, K", "Konstante von Registerpaar subtrahieren (r24–r30; K 0–63)", "Rd+1:Rd ← Rd+1:Rd − K", "SVNZC", "2"],
    and: ["Rd, Rr", "Bitweises UND", "Rd ← Rd & Rr", "SVNZ", "1"], andi: ["Rd, K", "UND mit Konstante (r16–r31)", "Rd ← Rd & K", "SVNZ", "1"],
    or: ["Rd, Rr", "Bitweises ODER", "Rd ← Rd | Rr", "SVNZ", "1"], ori: ["Rd, K", "ODER mit Konstante (r16–r31)", "Rd ← Rd | K", "SVNZ", "1"],
    eor: ["Rd, Rr", "Exklusiv-ODER", "Rd ← Rd ⊕ Rr", "SVNZ", "1"], com: ["Rd", "Einerkomplement (alle Bits umdrehen)", "Rd ← 0xFF − Rd", "SVNZC", "1"],
    neg: ["Rd", "Zweierkomplement (Vorzeichen wechseln)", "Rd ← 0x00 − Rd", "HSVNZC", "1"], sbr: ["Rd, K", "Bits setzen (= ORI)", "Rd ← Rd | K", "SVNZ", "1"],
    cbr: ["Rd, K", "Bits löschen (= ANDI mit ~K)", "Rd ← Rd & (0xFF − K)", "SVNZ", "1"], inc: ["Rd", "Um 1 erhöhen", "Rd ← Rd + 1", "SVNZ", "1"],
    dec: ["Rd", "Um 1 verringern", "Rd ← Rd − 1", "SVNZ", "1"], tst: ["Rd", "Auf null oder negativ prüfen (= AND Rd, Rd)", "Rd ← Rd & Rd", "SVNZ", "1"],
    clr: ["Rd", "Register löschen (= EOR Rd, Rd)", "Rd ← 0", "SVNZ", "1"], ser: ["Rd", "Register auf 0xFF setzen (r16–r31)", "Rd ← 0xFF", "–", "1"],
    mul: ["Rd, Rr", "Multiplizieren, vorzeichenlos", "r1:r0 ← Rd × Rr", "ZC", "2"], muls: ["Rd, Rr", "Multiplizieren, mit Vorzeichen (r16–r31)", "r1:r0 ← Rd × Rr", "ZC", "2"],
    mulsu: ["Rd, Rr", "Vorzeichen × vorzeichenlos (r16–r23)", "r1:r0 ← Rd × Rr", "ZC", "2"], fmul: ["Rd, Rr", "Festkomma-Multiplikation vorzeichenlos (r16–r23)", "r1:r0 ← (Rd × Rr) << 1", "ZC", "2"],
    fmuls: ["Rd, Rr", "Festkomma-Multiplikation mit Vorzeichen (r16–r23)", "r1:r0 ← (Rd × Rr) << 1", "ZC", "2"], fmulsu: ["Rd, Rr", "Festkomma-Mult. Vorzeichen × vorzeichenlos (r16–r23)", "r1:r0 ← (Rd × Rr) << 1", "ZC", "2"],
    rjmp: ["k", "Relativer Sprung (±2K Wörter)", "PC ← PC + k + 1", "–", "2"], ijmp: ["", "Indirekter Sprung zur Adresse in Z", "PC ← Z", "–", "2"],
    jmp: ["k", "Absoluter Sprung", "PC ← k", "–", "3"], rcall: ["k", "Relativer Unterprogrammaufruf", "Stapel ← PC + 1, PC ← PC + k + 1", "–", "3"],
    icall: ["", "Unterprogramm an Adresse in Z aufrufen", "Stapel ← PC + 1, PC ← Z", "–", "3"], call: ["k", "Unterprogrammaufruf (absolut)", "Stapel ← PC + 2, PC ← k", "–", "4"],
    ret: ["", "Rückkehr aus Unterprogramm", "PC ← Stapel", "–", "4"], reti: ["", "Rückkehr aus Interrupt (setzt I)", "PC ← Stapel, I ← 1", "I", "4"],
    cpse: ["Rd, Rr", "Vergleichen, überspringen wenn gleich", "wenn Rd = Rr: nächsten Befehl überspringen", "–", "1/2/3"],
    cp: ["Rd, Rr", "Vergleichen", "Rd − Rr (nur Flags)", "HSVNZC", "1"], cpc: ["Rd, Rr", "Vergleichen mit Übertrag", "Rd − Rr − C (nur Flags)", "HSVNZC", "1"],
    cpi: ["Rd, K", "Mit Konstante vergleichen (r16–r31)", "Rd − K (nur Flags)", "HSVNZC", "1"],
    sbrc: ["Rr, b", "Überspringen, wenn Bit im Register 0 ist", "wenn Rr(b) = 0: überspringen", "–", "1/2/3"], sbrs: ["Rr, b", "Überspringen, wenn Bit im Register 1 ist", "wenn Rr(b) = 1: überspringen", "–", "1/2/3"],
    sbic: ["A, b", "Überspringen, wenn Bit im I/O-Register 0 ist (A 0–31)", "wenn I/O(A,b) = 0: überspringen", "–", "1/2/3"], sbis: ["A, b", "Überspringen, wenn Bit im I/O-Register 1 ist (A 0–31)", "wenn I/O(A,b) = 1: überspringen", "–", "1/2/3"],
    brbs: ["s, k", "Springen, wenn SREG-Bit s gesetzt", "wenn SREG(s) = 1: PC ← PC + k + 1", "–", "1/2"], brbc: ["s, k", "Springen, wenn SREG-Bit s gelöscht", "wenn SREG(s) = 0: PC ← PC + k + 1", "–", "1/2"],
    breq: ["k", "Springen, wenn gleich (Z = 1)", "", "–", "1/2"], brne: ["k", "Springen, wenn ungleich (Z = 0)", "", "–", "1/2"], brcs: ["k", "Springen, wenn Carry gesetzt (C = 1)", "", "–", "1/2"],
    brcc: ["k", "Springen, wenn Carry gelöscht (C = 0)", "", "–", "1/2"], brsh: ["k", "Springen, wenn gleich oder größer, vorzeichenlos (C = 0)", "", "–", "1/2"],
    brlo: ["k", "Springen, wenn kleiner, vorzeichenlos (C = 1)", "", "–", "1/2"], brmi: ["k", "Springen, wenn negativ (N = 1)", "", "–", "1/2"], brpl: ["k", "Springen, wenn positiv (N = 0)", "", "–", "1/2"],
    brge: ["k", "Springen, wenn größer oder gleich, mit Vorzeichen (S = 0)", "", "–", "1/2"], brlt: ["k", "Springen, wenn kleiner, mit Vorzeichen (S = 1)", "", "–", "1/2"],
    brhs: ["k", "Springen, wenn Half-Carry gesetzt", "", "–", "1/2"], brhc: ["k", "Springen, wenn Half-Carry gelöscht", "", "–", "1/2"], brts: ["k", "Springen, wenn T gesetzt", "", "–", "1/2"],
    brtc: ["k", "Springen, wenn T gelöscht", "", "–", "1/2"], brvs: ["k", "Springen bei Überlauf (V = 1)", "", "–", "1/2"], brvc: ["k", "Springen ohne Überlauf (V = 0)", "", "–", "1/2"],
    brie: ["k", "Springen, wenn Interrupts an (I = 1)", "", "–", "1/2"], brid: ["k", "Springen, wenn Interrupts aus (I = 0)", "", "–", "1/2"],
    sbi: ["A, b", "Bit im I/O-Register setzen (A 0–31)", "I/O(A,b) ← 1", "–", "2"], cbi: ["A, b", "Bit im I/O-Register löschen (A 0–31)", "I/O(A,b) ← 0", "–", "2"],
    lsl: ["Rd", "Logisch nach links schieben (= ×2)", "C ← Rd(7), Rd ← Rd << 1", "HSVNZC", "1"], lsr: ["Rd", "Logisch nach rechts schieben (= ÷2 vorzeichenlos)", "Rd ← Rd >> 1, C ← Rd(0)", "SVNZC", "1"],
    rol: ["Rd", "Links rotieren durch Carry", "C ← Rd(7), Rd ← (Rd << 1) | C", "HSVNZC", "1"], ror: ["Rd", "Rechts rotieren durch Carry", "Rd ← (C << 7) | (Rd >> 1)", "SVNZC", "1"],
    asr: ["Rd", "Arithmetisch rechts schieben (÷2 mit Vorzeichen)", "Rd(6..0) ← Rd(7..1), Bit 7 bleibt", "SVNZC", "1"], swap: ["Rd", "Halbbytes tauschen", "Rd(7..4) ↔ Rd(3..0)", "–", "1"],
    bset: ["s", "SREG-Bit setzen", "SREG(s) ← 1", "s", "1"], bclr: ["s", "SREG-Bit löschen", "SREG(s) ← 0", "s", "1"],
    bst: ["Rd, b", "Bit ins T-Flag kopieren", "T ← Rd(b)", "T", "1"], bld: ["Rd, b", "T-Flag in Bit laden", "Rd(b) ← T", "–", "1"],
    sec: ["", "Carry setzen", "C ← 1", "C", "1"], clc: ["", "Carry löschen", "C ← 0", "C", "1"], sen: ["", "N setzen", "N ← 1", "N", "1"], cln: ["", "N löschen", "N ← 0", "N", "1"],
    sez: ["", "Z setzen", "Z ← 1", "Z", "1"], clz: ["", "Z löschen", "Z ← 0", "Z", "1"], sei: ["", "Interrupts global einschalten", "I ← 1", "I", "1"], cli: ["", "Interrupts global ausschalten", "I ← 0", "I", "1"],
    ses: ["", "S setzen", "S ← 1", "S", "1"], cls: ["", "S löschen", "S ← 0", "S", "1"], sev: ["", "V setzen", "V ← 1", "V", "1"], clv: ["", "V löschen", "V ← 0", "V", "1"],
    set: ["", "T setzen", "T ← 1", "T", "1"], clt: ["", "T löschen", "T ← 0", "T", "1"], seh: ["", "H setzen", "H ← 1", "H", "1"], clh: ["", "H löschen", "H ← 0", "H", "1"],
    mov: ["Rd, Rr", "Register kopieren", "Rd ← Rr", "–", "1"], movw: ["Rd, Rr", "Registerpaar kopieren (gerade Register)", "Rd+1:Rd ← Rr+1:Rr", "–", "1"],
    ldi: ["Rd, K", "Konstante laden (r16–r31)", "Rd ← K", "–", "1"], ld: ["Rd, X|X+|-X|Y|Y+|-Y|Z|Z+|-Z", "Indirekt aus dem Datenspeicher laden", "Rd ← (X/Y/Z)", "–", "2"],
    ldd: ["Rd, Y+q | Z+q", "Indirekt mit Versatz laden (q 0–63)", "Rd ← (Y + q)", "–", "2"], lds: ["Rd, k", "Direkt aus dem Datenspeicher laden", "Rd ← (k)", "–", "2"],
    st: ["X|X+|-X|Y|Y+|-Y|Z|Z+|-Z, Rr", "Indirekt in den Datenspeicher schreiben", "(X/Y/Z) ← Rr", "–", "2"], std: ["Y+q | Z+q, Rr", "Indirekt mit Versatz schreiben (q 0–63)", "(Y + q) ← Rr", "–", "2"],
    sts: ["k, Rr", "Direkt in den Datenspeicher schreiben", "(k) ← Rr", "–", "2"], lpm: ["[Rd, Z | Z+]", "Aus dem Programmspeicher laden (Byteadresse in Z)", "Rd ← Flash(Z)", "–", "3"],
    spm: ["", "Programmspeicher schreiben (im Simulator ohne Wirkung)", "", "–", "–"], in: ["Rd, A", "Aus I/O-Register lesen (A 0–63)", "Rd ← I/O(A)", "–", "1"],
    out: ["A, Rr", "In I/O-Register schreiben (A 0–63)", "I/O(A) ← Rr", "–", "1"], push: ["Rr", "Register auf den Stapel legen", "Stapel ← Rr, SP ← SP − 1", "–", "2"],
    pop: ["Rd", "Register vom Stapel holen", "SP ← SP + 1, Rd ← Stapel", "–", "2"], nop: ["", "Nichts tun", "", "–", "1"], sleep: ["", "Schlafmodus (im Simulator wie NOP)", "", "–", "1"],
    wdr: ["", "Watchdog zurücksetzen", "", "–", "1"], break: ["", "Haltepunkt: Simulator hält hier an", "", "–", "1"]
  };
  const DIRECTIVES = ["include", "def", "undef", "equ", "set", "org", "cseg", "dseg", "eseg", "db", "dw", "dd", "byte", "macro", "endm", "endmacro",
    "if", "ifdef", "ifndef", "elif", "else", "endif", "exit", "device", "list", "nolist", "listmac", "message", "warning", "error", "global", "globl", "section", "text", "data", "word", "ascii", "asciz", "string", "end", "csegsize", "overlap", "nooverlap"];

  /* ---------- Ausdrücke ---------- */
  class AsmErr extends Error {}
  const err = m => { throw new AsmErr(m); };
  function tokenize(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      let m;
      if ((m = /^(0x[0-9a-f]+|\$[0-9a-f]+|0b[01]+|[0-9][0-9a-f]*h\b|[01]+b\b|\d+)/i.exec(s.slice(i))) && !(c === "$" && !/[0-9a-f]/i.test(s[i + 1] || ""))) {
        let x = m[0], v;
        if (/^0x/i.test(x)) v = parseInt(x.slice(2), 16); else if (x[0] === "$") v = parseInt(x.slice(1), 16);
        else if (/^0b/i.test(x)) v = parseInt(x.slice(2), 2); else if (/h$/i.test(x)) v = parseInt(x.slice(0, -1), 16);
        else if (/^[01]+b$/i.test(x)) v = parseInt(x.slice(0, -1), 2); else if (/^0\d/.test(x)) v = parseInt(x, 8); else v = parseInt(x, 10);
        t.push({ t: "n", v }); i += x.length; continue;
      }
      if (c === "'") {
        const m2 = /^'(\\.|[^\\'])'/.exec(s.slice(i));
        if (!m2) err("Zeichen in ' ' unvollständig");
        const ch = m2[1].length === 2 ? ({ n: 10, r: 13, t: 9, 0: 0, "\\": 92, "'": 39 })[m2[1][1]] ?? m2[1].charCodeAt(1) : m2[1].charCodeAt(0);
        t.push({ t: "n", v: ch }); i += m2[0].length; continue;
      }
      if ((m = /^[A-Za-z_.@][\w.@]*/.exec(s.slice(i)))) { t.push({ t: "id", v: m[0] }); i += m[0].length; continue; }
      if ((m = /^(<<|>>|<=|>=|==|!=|&&|\|\||[-+*/%&|^~!()<>,?:])/.exec(s.slice(i)))) { t.push({ t: "op", v: m[0] }); i += m[0].length; continue; }
      err("Unerwartetes Zeichen „" + c + "“");
    }
    return t;
  }
  const FUNCS = { LOW: v => v & 0xFF, LO8: v => v & 0xFF, HIGH: v => (v >> 8) & 0xFF, HI8: v => (v >> 8) & 0xFF, BYTE1: v => v & 0xFF, BYTE2: v => (v >> 8) & 0xFF,
    BYTE3: v => (v >> 16) & 0xFF, BYTE4: v => (v >>> 24) & 0xFF, LWRD: v => v & 0xFFFF, HWRD: v => (v >>> 16) & 0xFFFF, PAGE: v => (v >> 16) & 0x3F,
    EXP2: v => 2 ** v, LOG2: v => v > 0 ? Math.floor(Math.log2(v)) : 0, ABS: v => Math.abs(v), PM: v => v, _BV: v => 1 << v,
    _SFR_IO_ADDR: v => v >= 0x20 && v < 0x60 ? v - 0x20 : v, _SFR_MEM_ADDR: v => v < 0x40 ? v + 0x20 : v };
  // ctx.sym(name) → Wert oder undefined; ctx.pc
  function evaluate(src, ctx) {
    const t = tokenize(src); let p = 0;
    const peek = () => t[p], next = () => t[p++];
    const isOp = v => t[p] && t[p].t === "op" && t[p].v === v;
    const LV = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", "<=", ">", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]];
    function bin(l) {
      if (l === LV.length) return unary();
      let a = bin(l + 1);
      while (peek() && peek().t === "op" && LV[l].includes(peek().v)) {
        const o = next().v, b = bin(l + 1);
        a = o === "||" ? +(a || b) : o === "&&" ? +(a && b) : o === "|" ? a | b : o === "^" ? a ^ b : o === "&" ? a & b : o === "==" ? +(a === b) : o === "!=" ? +(a !== b)
          : o === "<" ? +(a < b) : o === "<=" ? +(a <= b) : o === ">" ? +(a > b) : o === ">=" ? +(a >= b) : o === "<<" ? a << b : o === ">>" ? a >> b
          : o === "+" ? a + b : o === "-" ? a - b : o === "*" ? Math.imul(a, b) : b === 0 ? err("Division durch null") : o === "/" ? Math.trunc(a / b) : a % b;
      }
      return a;
    }
    function tern() { const c = bin(0); if (isOp("?")) { next(); const a = tern(); if (!isOp(":")) err("„:“ fehlt"); next(); const b = tern(); return c ? a : b; } return c; }
    function unary() {
      if (isOp("-")) { next(); return -unary(); }
      if (isOp("+")) { next(); return unary(); }
      if (isOp("~")) { next(); return ~unary(); }
      if (isOp("!")) { next(); return +!unary(); }
      return prim();
    }
    function prim() {
      const x = next();
      if (!x) err("Ausdruck unvollständig");
      if (x.t === "n") return x.v;
      if (x.t === "op" && x.v === "(") { const v = tern(); if (!isOp(")")) err("„)“ fehlt"); next(); return v; }
      if (x.t === "id") {
        const U = x.v.toUpperCase();
        if (isOp("(") && FUNCS[U]) { next(); const v = tern(); if (!isOp(")")) err("„)“ fehlt"); next(); return FUNCS[U](v); }
        if (U === "PC") return ctx.pc;
        const v = ctx.sym(x.v);
        if (v === undefined) { if (ctx.lenient) { ctx.unknown = true; return 0; } err("Unbekannter Name „" + x.v + "“" + (FUNCS[U] ? " (Klammer fehlt)" : "")); }
        return v;
      }
      err("Unerwartet: „" + x.v + "“");
    }
    if (!t.length) err("Wert fehlt");
    const v = tern();
    if (p < t.length) err("Unerwartet: „" + t[p].v + "“");
    return v;
  }

  /* ---------- Hilfen ---------- */
  function splitArgs(s) {
    const out = []; let cur = "", depth = 0, q = null;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { cur += c; if (c === "\\") { cur += s[++i] || ""; continue; } if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; cur += c; continue; }
      if (c === "(") depth++; if (c === ")") depth--;
      if (c === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim() || out.length) out.push(cur.trim());
    return out;
  }
  // Kommentare entfernen (; // /* */), Strings beachten
  function stripComments(lines) {
    let inBlock = false;
    return lines.map(l => {
      let o = "", q = null;
      for (let i = 0; i < l.length; i++) {
        const c = l[i];
        if (inBlock) { if (c === "*" && l[i + 1] === "/") { inBlock = false; i++; } continue; }
        if (q) { o += c; if (c === "\\") { o += l[++i] || ""; continue; } if (c === q) q = null; continue; }
        if (c === '"') { q = c; o += c; continue; }
        if (c === "'" && /^'(\\.|[^\\'])'/.test(l.slice(i))) { const m = /^'(\\.|[^\\'])'/.exec(l.slice(i)); o += m[0]; i += m[0].length - 1; continue; }
        if (c === ";" || (c === "/" && l[i + 1] === "/")) break;
        if (c === "/" && l[i + 1] === "*") { inBlock = true; i++; continue; }
        o += c;
      }
      return o;
    });
  }
  function parseString(s) {
    const m = /^"((?:\\.|[^"\\])*)"$/.exec(s.trim());
    if (!m) return null;
    return m[1].replace(/\\(n|r|t|0|\\|"|'|x[0-9a-fA-F]{2})/g, (_, e) => e[0] === "x" ? String.fromCharCode(parseInt(e.slice(1), 16)) : ({ n: "\n", r: "\r", t: "\t", 0: "\0", "\\": "\\", '"': '"', "'": "'" })[e]);
  }

  /* ---------- eingebaute Include-Dateien ---------- */
  // init.inc: Bibliothek der Vorlesung Technische Informatik (HS Bund, Brühl) – Stapel anlegen, Unterprogramm waitMs
  const INCLUDES = { "init.inc": ";+-----------------------------------------------------------------------\n;| Title\t\t   : Bibliothek für Standardfunktionen der Vorlesung\n;|                   Technische Informatik an der Hochschule\n;|                   des Bundes für öffentliche Verwaltung in Brühl\n;+-----------------------------------------------------------------------\n;| Funktion\t\t   : Initialisierung des Stacks\n;|                   Bereitstellen von Unterprogrammen zur seriellen\n;|                   Ein- und Ausgabe\n;| Voraussetzungen : USB-Programmer im Datenmodus\n;+-----------------------------------------------------------------------\n;| Prozessor       : ATmega328P\n;| Sprache         : Assembler\n;| Datum           : 2020-12-09\n;| Version         : 2.0\n;| Autor           : Fabian Weber; weber.fabian@web.de\n;+-----------------------------------------------------------------------\n\n;-------------Stapel anlegen---------------------------------------------\n\t\t\tldi\t\tr16,LOW(RAMEND)\n\t\t\tout\t\tSPL,r16\n\t\t\tldi\t\tr16,HIGH(RAMEND)\n\t\t\tout\t\tSPH,r16\n\t\t\n\n;------------restliche Bibliothek beim INCLUDE überspringen--------------\n\t\t\trjmp initEnd\n\n;------------------------------------------------------------------------\n; UP WaitMs, Warteroutine im Millisekundenbereich (10ms)\nwaitMs:     push    r16                 ;r16 sichern\n            push    r17                 ;r17 sichern\n            push    r18                 ;r18 sichern\n            ldi     r16,10              ;Laufvariable ca 10 ms bei 3,6MHz\nloop1:      ldi     r17,0xFF            ;Laufvariable loop1\nloop2:      ldi     r18,13              ;Laufvariable loop3\nloop3:      dec     r18                 ;Z3 -1 hier Kalibrierung auf MCU Takt\n            brne    loop3               ;Solange nicht NULL\n            dec     r17                 ;Zähler 2 -1\n            brne    loop2               ;Solange nicht NULL\n            dec     r16                 ;Zähler1 -1\n            brne    loop1               ;Solange nicht NULL\n            pop     r18                 ;r18 wiederherstellen\n            pop     r17                 ;r17 wiederherstellen\n            pop     r16                 ;r16 wiederherstellen\n            ret                         ;Rücksprung\n;------------------------------------------------------------------------\n\ninitEnd:\n" };

  /* ---------- Übersetzen ---------- */
  function assemble(src) {
    const rawLines = String(src || "").replace(/\r\n?/g, "\n").split("\n");
    const lines = stripComments(rawLines);
    const errors = [], warnings = [];
    const E = (line, msg) => { if (errors.length < 60 && !errors.some(e => e.line === line && e.msg === msg)) errors.push({ line, msg }); };
    const W = (line, msg) => { if (warnings.length < 60 && !warnings.some(e => e.line === line && e.msg === msg)) warnings.push({ line, msg }); };

    /* 1) Makros, bedingte Übersetzung und #define auflösen → Anweisungsliste */
    const macros = {}, defines = {};
    const stmts = [];
    let macroDef = null, condStack = [], exitAt = -1, mcount = 0;
    const active = () => condStack.every(c => c.on);
    const preSym = n => { const U = n.toUpperCase(); if (U in defines) return defines[U]; if (U in preEqu) return preEqu[U]; if (U in DEF) return DEF[U]; return undefined; };
    const preEqu = {};
    function evalCond(expr, line) { try { return !!evaluate(expr, { sym: preSym, pc: 0 }); } catch (e) { E(line, "Bedingung: " + e.message); return false; } }
    function expandInto(textLines, origin, depth) {
      for (let k = 0; k < textLines.length; k++) {
        let text = textLines[k];
        const line = origin != null ? origin : k + 1;
        if (exitAt >= 0) break;
        const tr = text.trim();
        const dm = /^[.#]\s*(\w+)\b\s*(.*)$/.exec(tr);
        const dname = dm ? dm[1].toLowerCase() : "";
        // Makrodefinition sammeln
        if (macroDef) {
          if (dm && (dname === "endm" || dname === "endmacro")) { macros[macroDef.name] = macroDef; macroDef = null; }
          else macroDef.body.push(text);
          continue;
        }
        // bedingte Übersetzung
        if (dm && ["if", "ifdef", "ifndef", "elif", "else", "endif"].includes(dname)) {
          if (dname === "if" || dname === "ifdef" || dname === "ifndef") {
            const parent = active();
            let on = false;
            if (parent) on = dname === "if" ? evalCond(dm[2], line) : (preSym(dm[2].trim()) !== undefined || !!macros[dm[2].trim().toUpperCase()]) === (dname === "ifdef");
            condStack.push({ on: parent && on, done: on, parent, line });
          } else if (!condStack.length) E(line, "." + dname + " ohne passendes .if");
          else {
            const c = condStack[condStack.length - 1];
            if (dname === "endif") condStack.pop();
            else if (dname === "else") { c.on = c.parent && !c.done; c.done = true; }
            else { const on = !c.done && c.parent && evalCond(dm[2], line); c.on = on; c.done = c.done || on; }
          }
          continue;
        }
        if (!active()) continue;
        if (dm && dname === "macro") {
          const nm = dm[2].trim().split(/[\s,]+/)[0];
          if (!nm) { E(line, ".macro braucht einen Namen"); continue; }
          macroDef = { name: nm.toUpperCase(), body: [], line };
          continue;
        }
        if (dm && (dname === "endm" || dname === "endmacro")) { E(line, "." + dname + " ohne .macro"); continue; }
        if (dm && (dname === "exit" || dname === "end")) { exitAt = line; break; }
        if (dm && dm[0][0] === "#" && dname === "define") {
          const m2 = /^(\w+)\s*(.*)$/.exec(dm[2]);
          if (!m2) { E(line, "#define braucht einen Namen"); continue; }
          try { defines[m2[1].toUpperCase()] = m2[2].trim() ? evaluate(m2[2], { sym: preSym, pc: 0 }) : 1; } catch (e) { E(line, "#define: " + e.message); }
          continue;
        }
        // eingebaute Include-Dateien (z. B. init.inc der Hochschule) an dieser Stelle einsetzen
        if (dm && dname === "include") {
          const fn = (/["<]([^">]+)[">]/.exec(dm[2]) || [, dm[2].trim()])[1].split(/[\\/]/).pop().toLowerCase();
          const inc = INCLUDES[fn];
          if (inc) {
            if (depth > 20) { E(line, "Include-Dateien zu tief verschachtelt"); continue; }
            expandInto(stripComments(inc.split("\n")), line, depth + 1);
            continue;
          }
          if (dm[0][0] === "#") continue;
        }
        if (dm && dm[0][0] === "#" && dname === "pragma") continue;
        if (dm && dm[0][0] === "#") { W(line, "Präprozessor-Befehl #" + dname + " wird ignoriert"); continue; }
        // vorläufige .equ für Bedingungen merken
        const em = /^\.(equ|set)\s+(\w+)\s*=\s*(.+)$/i.exec(tr);
        if (em) { try { preEqu[em[2].toUpperCase()] = evaluate(em[3], { sym: preSym, pc: 0 }); } catch (e) {} }
        // Makroaufruf?
        const lm = /^((?:[A-Za-z_][\w]*:)?)\s*([A-Za-z_]\w*)\b\s*(.*)$/.exec(tr);
        if (lm && macros[lm[2].toUpperCase()] && !T[lm[2].toLowerCase()]) {
          if (depth > 20) { E(line, "Makros zu tief verschachtelt"); continue; }
          if (lm[1]) stmts.push({ line, text: lm[1] });
          const mc = macros[lm[2].toUpperCase()], args = splitArgs(lm[3]), id = ++mcount;
          const labels = mc.body.map(b => (/^\s*([A-Za-z_]\w*):/.exec(b) || [])[1]).filter(Boolean);
          const body = mc.body.map(b => {
            let x = b.replace(/@(\d)/g, (_, n) => args[+n] != null ? args[+n] : (E(line, "Makro " + mc.name + ": Parameter @" + n + " fehlt"), "0"));
            labels.forEach(lb => { x = x.replace(new RegExp("\\b" + lb + "\\b", "g"), lb + "_m" + id); });
            return x;
          });
          expandInto(stripComments(body), line, depth + 1);
          continue;
        }
        if (tr) stmts.push({ line, text: tr, macro: origin != null });
      }
    }
    expandInto(lines, null, 0);
    if (macroDef) E(macroDef.line, ".macro " + macroDef.name + " ohne .endm");
    condStack.forEach(c => E(c.line, ".if ohne .endif"));

    /* 2) zwei Durchläufe: Adressen bestimmen, dann Maschinencode erzeugen */
    const labels = {}, equ = {}, regdef = {};
    let symKinds = {};
    const flash = new Uint16Array(0x4000).fill(0xFFFF), used = new Uint8Array(0x4000);
    const eeprom = new Uint8Array(1024).fill(0xFF), eeUsed = new Uint8Array(1024);
    let listing = [], dataEnd = 0x100, eeEnd = 0, maxAddr = 0;
    const lineAddr = {};
    function symVal(n) {
      const U = n.toUpperCase();
      if (U in labels) return labels[U];
      if (U in equ) return equ[U];
      if (U in defines) return defines[U];
      if (U in DEF) return DEF[U];
      return undefined;
    }
    function reg(s, line) {
      const x = s.trim(), U = x.toUpperCase();
      if (U in regdef) return regdef[U];
      let m = /^r(\d{1,2})$/i.exec(x);
      if (m && +m[1] < 32) return +m[1];
      if (U in REG_ALIAS) return REG_ALIAS[U];
      err(m ? "Register " + x + " gibt es nicht (r0–r31)" : x ? "„" + x + "“ ist kein Register" : "Register fehlt");
    }
    for (let pass = 1; pass <= 2; pass++) {
      let seg = "c", pc = 0, dpc = 0x100, epc = 0;
      Object.keys(regdef).forEach(k => delete regdef[k]);
      if (pass === 2) Object.keys(equ).forEach(k => { if (symKinds[k] === "set") delete equ[k]; });
      for (const st of stmts) {
        const { line } = st;
        let text = st.text;
        try {
          // Marke
          let lm;
          while ((lm = /^([A-Za-z_][\w]*):\s*/.exec(text))) {
            const U = lm[1].toUpperCase();
            if (pass === 1) {
              if (U in labels || U in equ) E(line, "Marke „" + lm[1] + "“ ist doppelt vergeben");
              else if (T[lm[1].toLowerCase()]) E(line, "„" + lm[1] + "“ ist ein Befehlsname und kann keine Marke sein");
              else labels[U] = seg === "c" ? pc : seg === "d" ? dpc : epc;
              symKinds[U] = "label" + seg;
            }
            text = text.slice(lm[0].length);
          }
          if (!text) { if (pass === 2 && seg === "c") lineAddr[line] = lineAddr[line] ?? pc; continue; }
          const ctx = { sym: symVal, pc, lenient: pass === 1 };
          const ev = (s, c) => evaluate(s, Object.assign({}, ctx, c || {}));
          // Direktive
          const dm = /^\.(\w+)\b\s*(.*)$/.exec(text);
          if (dm) {
            const d = dm[1].toLowerCase(), arg = dm[2].trim();
            if (d === "equ" || d === "set") {
              const m2 = /^(\w+)\s*=\s*(.+)$/.exec(arg);
              if (!m2) err("." + d + " braucht die Form: ." + d + " NAME = Wert");
              const U = m2[1].toUpperCase();
              const c2 = { lenient: pass === 1 }; const v = ev(m2[2], c2);
              if (pass === 1 && d === "equ" && (U in equ) && symKinds[U] === "equ") E(line, "„" + m2[1] + "“ ist schon mit .equ festgelegt (für änderbare Werte .set benutzen)");
              if (pass === 1 && (U in labels)) E(line, "„" + m2[1] + "“ ist schon eine Marke");
              equ[U] = v; symKinds[U] = d;
            } else if (d === "def") {
              const m2 = /^(\w+)\s*=\s*(\w+)$/.exec(arg);
              if (!m2) err(".def braucht die Form: .def name = r16");
              regdef[m2[1].toUpperCase()] = reg(m2[2], line); symKinds[m2[1].toUpperCase()] = "def";
            } else if (d === "undef") { delete regdef[arg.toUpperCase()]; }
            else if (d === "org") {
              const v = ev(arg, { lenient: false });
              if (seg === "c") { if (v < 0 || v >= 0x4000) err(".org " + v + " liegt außerhalb des Flash (0–0x3FFF)"); pc = v; }
              else if (seg === "d") { if (v < 0x100) W(line, ".org im Datensegment unter 0x100 überschreibt Register/I-O"); dpc = v; }
              else epc = v;
            }
            else if (d === "cseg" || d === "text") seg = "c";
            else if (d === "dseg" || d === "data") seg = "d";
            else if (d === "eseg") seg = "e";
            else if (d === "section") seg = /data|bss/.test(arg) ? "d" : /eeprom/.test(arg) ? "e" : "c";
            else if (d === "byte" && (seg === "d" || splitArgs(arg).length === 1 && seg !== "c")) {
              const n = ev(arg, { lenient: false });
              if (seg === "d") dpc += n; else epc += n;
            }
            else if (d === "db" || d === "byte" || d === "ascii" || d === "asciz" || d === "string") {
              const bytes = [];
              splitArgs(arg).forEach(a => {
                const s = parseString(a);
                if (s != null) { for (const ch of s) { const cc = ch.charCodeAt(0); if (cc > 255) W(line, "Zeichen „" + ch + "“ passt nicht in ein Byte"); bytes.push(cc & 0xFF); } }
                else { const v = ev(a); if (pass === 2 && (v < -128 || v > 255)) W(line, "Wert " + v + " passt nicht in ein Byte"); bytes.push(v & 0xFF); }
              });
              if (d === "asciz" || d === "string") bytes.push(0);
              if (seg === "c") {
                if (bytes.length % 2) { bytes.push(0); if (pass === 2 && d === "db") W(line, ".db mit ungerader Byteanzahl: ein 0-Byte wird angehängt"); }
                const words = [];
                for (let i = 0; i < bytes.length; i += 2) words.push(bytes[i] | (bytes[i + 1] << 8));
                emit(words, "." + d + " " + arg);
              } else if (seg === "e") { if (pass === 2) bytes.forEach((b, i) => { if (epc + i < 1024) { eeprom[epc + i] = b; eeUsed[epc + i] = 1; } else E(line, "EEPROM voll (1024 Bytes)"); }); epc += bytes.length; }
              else { if (pass === 2) W(line, "Im Datensegment werden keine Startwerte gespeichert – nutze .byte zum Reservieren"); dpc += bytes.length; }
            }
            else if (d === "dw" || d === "word") {
              const words = splitArgs(arg).map(a => { const v = ev(a); if (pass === 2 && (v < -32768 || v > 65535)) W(line, "Wert " + v + " passt nicht in 16 Bit"); return v & 0xFFFF; });
              if (seg === "c") emit(words, ".dw " + arg);
              else if (seg === "e") { if (pass === 2) words.forEach((w, i) => { eeprom[epc + 2 * i] = w & 0xFF; eeprom[epc + 2 * i + 1] = w >> 8; eeUsed[epc + 2 * i] = eeUsed[epc + 2 * i + 1] = 1; }); epc += 2 * words.length; }
              else dpc += 2 * words.length;
            }
            else if (d === "dd") {
              const vals = splitArgs(arg).map(a => ev(a) >>> 0);
              if (seg === "c") emit(vals.flatMap(v => [v & 0xFFFF, v >>> 16]), ".dd " + arg); else if (seg === "e") epc += 4 * vals.length; else dpc += 4 * vals.length;
            }
            else if (d === "include") { if (pass === 1 && !/m328p?def|io\.h/i.test(arg)) W(line, "Eingebaut sind nur m328pdef.inc und " + Object.keys(INCLUDES).join(", ") + " – " + arg + " wird nicht geladen"); }
            else if (d === "device") { if (pass === 1 && !/atmega328p?\b/i.test(arg)) W(line, "Der Simulator kennt nur den ATmega328P (Arduino Uno)"); }
            else if (d === "message") { if (pass === 2) W(line, "Meldung: " + (parseString(arg) ?? arg)); }
            else if (d === "warning") { if (pass === 2) W(line, parseString(arg) ?? arg); }
            else if (d === "error") { if (pass === 2) E(line, parseString(arg) ?? arg); }
            else if (["list", "nolist", "listmac", "global", "globl", "csegsize", "overlap", "nooverlap", "type", "size", "func", "endfunc", "align", "extern", "p2align"].includes(d)) {}
            else err("Unbekannte Direktive ." + dm[1]);
            continue;
          }
          // Befehl
          const im = /^([A-Za-z]+)\b\s*(.*)$/.exec(text);
          if (!im) err("Unverständliche Zeile");
          const mn = im[1].toLowerCase(), info = T[mn];
          if (!info) {
            const near = MNEMONICS.filter(x => x[0] === mn[0] && Math.abs(x.length - mn.length) <= 1 && [...x].filter((c, i) => c === mn[i]).length >= Math.min(x.length, mn.length) - 1).slice(0, 3);
            err("Unbekannter Befehl „" + im[1] + "“" + (near.length ? " – meintest du " + near.join(", ") + "?" : ""));
          }
          if (seg !== "c") err("Befehle gehören ins Codesegment (.cseg)");
          const size = TWO.has(mn) ? 2 : 1;
          if (pass === 1) { emit(new Array(size).fill(0), text); continue; }
          lineAddr[line] = lineAddr[line] ?? pc;
          encode.regdef = regdef;
          emit(encode(mn, info, splitArgs(im[2]), pc, ev, line), text);
        } catch (e) {
          if (!(e instanceof AsmErr)) throw e;
          if (pass === 2 || !/Unbekannter Name/.test(e.message)) E(line, e.message);
          if (pass === 1 && /^[A-Za-z]+\b/.test(text) && !/^\./.test(text) && T[(/^([A-Za-z]+)/.exec(text) || [])[1]?.toLowerCase()]) {
            const mn = /^([A-Za-z]+)/.exec(text)[1].toLowerCase(); if (seg === "c") pc += TWO.has(mn) ? 2 : 1;
          }
        }
        function emit(words, txt) {
          if (pass === 2) {
            words.forEach((w, i) => {
              const a = pc + i;
              if (a >= 0x4000) { E(line, "Programm passt nicht in den Flash (16K Wörter)"); return; }
              if (used[a]) E(line, "Code überlappt an Adresse 0x" + a.toString(16).toUpperCase().padStart(4, "0") + " (prüfe .org)");
              flash[a] = w; used[a] = 1;
            });
            listing.push({ addr: pc, words: words.slice(), line, text: txt.replace(/\s+/g, " ").trim(), macro: !!st.macro });
            maxAddr = Math.max(maxAddr, pc + words.length);
          }
          pc += words.length;
        }
      }
      dataEnd = dpc; eeEnd = epc;
    }
    errors.sort((a, b) => a.line - b.line);
    warnings.sort((a, b) => a.line - b.line);
    const lineOf = new Int32Array(0x4000).fill(-1);
    listing.forEach(l => l.words.forEach((_, i) => { lineOf[l.addr + i] = l.line; }));
    const words = used.reduce((a, x) => a + x, 0);
    // Symbole für die Anzeige
    const symbols = {};
    Object.entries(labels).forEach(([k, v]) => symbols[k] = { v, kind: symKinds[k] });
    Object.entries(equ).forEach(([k, v]) => symbols[k] = { v, kind: symKinds[k] || "equ" });
    return { ok: !errors.length, errors, warnings, flash, used, words, maxAddr, listing, lineOf, lineAddr, labels, symbols, regdef: Object.assign({}, regdef),
      dataUsed: Math.max(0, dataEnd - 0x100), eeprom, eeUsed: eeUsed.some(x => x), lines: rawLines.length, exitAt };
  }

  function encode(mn, info, a, pc, ev, line) {
    const f = info.fmt, op = info.op;
    const need = n => { if (a.length !== n || a.some(x => x === "")) err(mn.toUpperCase() + " braucht " + (n === 0 ? "keine Operanden" : n === 1 ? "einen Operanden" : n + " Operanden, durch Komma getrennt") + (DOC[mn] && DOC[mn][0] ? " (" + mn.toUpperCase() + " " + DOC[mn][0] + ")" : "")); };
    const R = (s, lo, hi, why) => {
      const r = reg2(s);
      if (r < (lo || 0) || r > (hi ?? 31)) err(mn.toUpperCase() + ": Register r" + r + " geht hier nicht" + (why ? " – " + why : " (nur r" + lo + "–r" + hi + ")"));
      return r;
    };
    const K = (s, lo, hi, what) => {
      const v = ev(s);
      if (v < lo || v > hi) err((what || "Wert") + " " + v + " liegt außerhalb von " + lo + "…" + hi);
      return v;
    };
    const rel = (s, bitsN) => {
      const target = ev(s), k = target - (pc + 1), lim = 1 << (bitsN - 1);
      if (k < -lim || k >= lim) err("Sprungziel zu weit entfernt (" + k + " Wörter, erlaubt ±" + lim + ")" + (bitsN === 7 ? " – kehre die Bedingung um und springe mit RJMP/JMP" : " – benutze JMP/CALL"));
      return k & ((1 << bitsN) - 1);
    };
    function reg2(s) {
      const x = s.trim(), U = x.toUpperCase();
      const rd = encode.regdef;
      if (rd && U in rd) return rd[U];
      const m = /^r(\d{1,2})$/i.exec(x);
      if (m && +m[1] < 32) return +m[1];
      if (U in REG_ALIAS) return REG_ALIAS[U];
      err(m ? "Register " + x + " gibt es nicht (r0–r31)" : x ? "„" + x + "“ ist kein Register" + (/^\d|^0x|^\$/.test(x) ? " (für Zahlen z. B. LDI benutzen)" : "") : "Register fehlt");
    }
    const dr = (d, r) => op | ((r & 0x10) << 5) | ((d & 0x1F) << 4) | (r & 0x0F);
    switch (f) {
      case "dr": { need(2); const d = R(a[0]), r = R(a[1]); return [dr(d, r)]; }
      case "dd": { need(1); const d = R(a[0]); return [dr(d, d)]; }
      case "hK": case "hKc": {
        need(2); const d = R(a[0], 16, 31, "nur r16–r31 (für r0–r15 erst in r16 laden und dann MOV)");
        let k = K(a[1], -128, 255, "Konstante"); if (f === "hKc") k = ~k;
        k &= 0xFF; return [op | ((k & 0xF0) << 4) | ((d - 16) << 4) | (k & 0x0F)];
      }
      case "ser": { need(1); const d = R(a[0], 16, 31); return [0xEF0F | ((d - 16) << 4)]; }
      case "d": { need(1); const d = R(a[0]); return [op | (d << 4)]; }
      case "wK": {
        need(2); const d = R(a[0], 24, 30, "nur r24, r26, r28, r30 (bzw. XL, YL, ZL)");
        if (d & 1) err(mn.toUpperCase() + " braucht ein gerades Register (r24, r26, r28, r30)");
        const k = K(a[1], 0, 63, "Konstante"); return [op | ((k & 0x30) << 2) | (((d - 24) >> 1) << 4) | (k & 0x0F)];
      }
      case "movw": { need(2); const d = R(a[0]), r = R(a[1]); if ((d | r) & 1) err("MOVW braucht gerade Register (r0, r2, … r30)"); return [op | ((d >> 1) << 4) | (r >> 1)]; }
      case "mh": { need(2); const d = R(a[0], 16, 31), r = R(a[1], 16, 31); return [op | ((d - 16) << 4) | (r - 16)]; }
      case "mq": { need(2); const d = R(a[0], 16, 23), r = R(a[1], 16, 23); return [op | ((d - 16) << 4) | (r - 16)]; }
      case "rel12": { need(1); return [op | rel(a[0], 12)]; }
      case "rel7": { need(1); return [info.op | (rel(a[0], 7) << 3) | info.s]; }
      case "sk": { need(2); const s = K(a[0], 0, 7, "SREG-Bit"); return [op | (rel(a[1], 7) << 3) | s]; }
      case "abs22": { need(1); const k = K(a[0], 0, 0x3FFF, "Adresse"); return [op | ((k >> 17 & 0x1F) << 4) | (k >> 16 & 1), k & 0xFFFF]; }
      case "lds": { need(2); const d = R(a[0]); const k = K(a[1], 0, 0xFFFF, "Adresse"); return [op | (d << 4), k]; }
      case "sts": { need(2); const k = K(a[0], 0, 0xFFFF, "Adresse"), r = R(a[1]); return [op | (r << 4), k]; }
      case "in": case "out": {
        need(2); const d = R(a[f === "in" ? 0 : 1]);
        const A = ev(a[f === "in" ? 1 : 0]);
        if (A < 0 || A > 63) err("I/O-Adresse " + A + " (0x" + (A >>> 0).toString(16).toUpperCase() + ") ist zu groß für " + mn.toUpperCase() + " (0–63) – für dieses Register LDS/STS benutzen");
        return [op | ((A & 0x30) << 5) | (d << 4) | (A & 0x0F)];
      }
      case "ioB": {
        need(2); const A = ev(a[0]);
        if (A < 0 || A > 31) err("I/O-Adresse " + A + " (0x" + (A >>> 0).toString(16).toUpperCase() + ") geht mit " + mn.toUpperCase() + " nicht (nur 0–31) – stattdessen IN/ORI/OUT bzw. LDS/STS");
        const b = K(a[1], 0, 7, "Bitnummer"); return [op | (A << 3) | b];
      }
      case "rb": { need(2); const d = R(a[0]); const b = K(a[1], 0, 7, "Bitnummer"); return [op | (d << 4) | b]; }
      case "s": { need(1); const s = K(a[0], 0, 7, "SREG-Bit"); return [op | (s << 4)]; }
      case "none": need(0); return [op];
      case "lpm": {
        if (a.length === 0 || (a.length === 1 && a[0] === "")) return [0x95C8];
        need(2); const d = R(a[0]); const z = a[1].replace(/\s/g, "").toUpperCase();
        if (z === "Z") return [0x9004 | (d << 4)]; if (z === "Z+") return [0x9005 | (d << 4)];
        err("LPM geht nur mit Z oder Z+");
      }
      case "ld": case "ldd": case "st": case "std": {
        need(2); const load = f[0] === "l";
        const d = R(load ? a[0] : a[1]); const p = (load ? a[1] : a[0]).replace(/\s/g, "");
        const P = p.toUpperCase();
        const tbl = load ? { X: 0x900C, "X+": 0x900D, "-X": 0x900E, Y: 0x8008, "Y+": 0x9009, "-Y": 0x900A, Z: 0x8000, "Z+": 0x9001, "-Z": 0x9002 }
          : { X: 0x920C, "X+": 0x920D, "-X": 0x920E, Y: 0x8208, "Y+": 0x9209, "-Y": 0x920A, Z: 0x8200, "Z+": 0x9201, "-Z": 0x9202 };
        if (tbl[P] != null && (f === "ld" || f === "st" || P === "Y" || P === "Z")) {
          if (/X\+|-X/.test(P) && (d === 26 || d === 27)) err("r26/r27 sind selbst der X-Zeiger – das Ergebnis ist undefiniert");
          if (/Y\+|-Y/.test(P) && (d === 28 || d === 29)) err("r28/r29 sind selbst der Y-Zeiger – das Ergebnis ist undefiniert");
          if (/Z\+|-Z/.test(P) && (d === 30 || d === 31)) err("r30/r31 sind selbst der Z-Zeiger – das Ergebnis ist undefiniert");
          return [tbl[P] | (d << 4)];
        }
        const m = /^([YZ])\+(.+)$/i.exec(p);
        if (m) {
          const q = K(m[2], 0, 63, "Versatz q");
          return [(m[1].toUpperCase() === "Y" ? 0x8008 : 0x8000) | (load ? 0 : 0x0200) | ((q & 0x20) << 8) | ((q & 0x18) << 7) | (d << 4) | (q & 7)];
        }
        if (/^X\+./i.test(p)) err("Mit Versatz geht nur Y+q oder Z+q (nicht X)");
        err(mn.toUpperCase() + ": Zeiger muss X, X+, -X, Y, Y+, -Y, Z, Z+, -Z" + (f.length === 3 ? " oder Y+q/Z+q" : "") + " sein");
      }
    }
    err("Interner Fehler bei " + mn);
  }

  function hex(r) {
    const out = [], hx = (n, w) => n.toString(16).toUpperCase().padStart(w, "0");
    const bytes = new Uint8Array(r.maxAddr * 2);
    for (let i = 0; i < r.maxAddr; i++) { bytes[2 * i] = r.flash[i] & 0xFF; bytes[2 * i + 1] = r.flash[i] >> 8; }
    for (let a = 0; a < bytes.length; a += 16) {
      const wa = a >> 1;
      let any = false; for (let i = 0; i < 8; i++) if (r.used[wa + i]) any = true;
      if (!any) continue;
      const chunk = bytes.slice(a, Math.min(a + 16, bytes.length));
      let sum = chunk.length + (a >> 8) + (a & 0xFF);
      chunk.forEach(b => sum += b);
      out.push(":" + hx(chunk.length, 2) + hx(a, 4) + "00" + [...chunk].map(b => hx(b, 2)).join("") + hx((-sum) & 0xFF, 2));
    }
    out.push(":00000001FF");
    return out.join("\r\n") + "\r\n";
  }

  /* ---------- Farben im Editor ---------- */
  const REGNAMES = new Set([...Array(32).keys()].map(i => "R" + i).concat(Object.keys(REG_ALIAS), ["X", "Y", "Z"]));
  function highlight(src, extraRegs) {
    const escH = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    let inBlock = false;
    return src.split("\n").map(line => {
      let o = "", i = 0;
      const push = (cls, s) => { o += cls ? '<span class="' + cls + '">' + escH(s) + "</span>" : escH(s); };
      if (inBlock) { const e = line.indexOf("*/"); if (e < 0) { push("c-com", line); return o; } push("c-com", line.slice(0, e + 2)); i = e + 2; inBlock = false; }
      let first = true;
      while (i < line.length) {
        const rest = line.slice(i); let m;
        if (rest[0] === ";" || rest.startsWith("//")) { push("c-com", rest); break; }
        if (rest.startsWith("/*")) { const e = rest.indexOf("*/", 2); if (e < 0) { push("c-com", rest); inBlock = true; break; } push("c-com", rest.slice(0, e + 2)); i += e + 2; continue; }
        if ((m = /^"(?:\\.|[^"\\])*"?/.exec(rest)) || (m = /^'(?:\\.|[^\\'])'/.exec(rest))) { push("c-str", m[0]); i += m[0].length; continue; }
        if ((m = /^[.#]\w+/.exec(rest)) && first) { push("c-dec", m[0]); i += m[0].length; first = false; continue; }
        if ((m = /^[A-Za-z_]\w*:/.exec(rest)) && first) { push("c-fn", m[0]); i += m[0].length; continue; }
        if ((m = /^(0x[0-9a-f]+|\$[0-9a-f]+|0b[01]+|\d+)\b/i.exec(rest))) { push("c-num", m[0]); i += m[0].length; first = false; continue; }
        if ((m = /^@\d/.exec(rest))) { push("c-self", m[0]); i += 2; continue; }
        if ((m = /^[A-Za-z_]\w*/.exec(rest))) {
          const w = m[0], U = w.toUpperCase(), L = w.toLowerCase();
          if (first && T[L]) push("c-kw", w);
          else if (REGNAMES.has(U) || (extraRegs && extraRegs.has(U))) push("c-bi", w);
          else if (FUNCS[U] && line[i + w.length] === "(") push("c-call", w);
          else if (U in DEF) push("c-const", w);
          else push("", w);
          first = false; i += w.length; continue;
        }
        push(/[-+*/&|^~<>=!,()]/.test(rest[0]) ? "c-op" : "", rest[0]); i++;
      }
      return o;
    }).join("\n");
  }

  /* ---------- Vorschläge ---------- */
  function suggest(src, pos) {
    const before = src.slice(0, pos), line = before.slice(before.lastIndexOf("\n") + 1);
    if (/;|\/\//.test(line.replace(/"(?:\\.|[^"\\])*"/g, ""))) return null;
    const m = /([A-Za-z_.][\w]*)$/.exec(line);
    const prefix = m ? m[1] : "";
    const head = line.slice(0, line.length - prefix.length);
    const atStart = /^\s*([A-Za-z_]\w*:\s*)?$/.test(head);
    const P = prefix.toUpperCase();
    const items = [];
    if (atStart && prefix[0] === ".") {
      DIRECTIVES.filter(d => ("." + d).startsWith(prefix.toLowerCase())).slice(0, 12).forEach(d => items.push({ k: "kw", w: "." + d }));
    } else if (atStart) {
      MNEMONICS.filter(x => x.startsWith(prefix.toLowerCase())).slice(0, 14).forEach(x => items.push({ k: "kw", w: x }));
    } else {
      const mn = (/^\s*(?:[A-Za-z_]\w*:\s*)?([A-Za-z]+)/.exec(line) || [])[1];
      const loc = new Set();
      (src.match(/^\s*([A-Za-z_]\w*):/gm) || []).forEach(x => loc.add(x.trim().slice(0, -1)));
      (src.match(/^\s*\.(?:equ|set|def)\s+(\w+)/gim) || []).forEach(x => loc.add(x.trim().split(/\s+/)[1]));
      [...loc].filter(x => x.toUpperCase().startsWith(P) && x !== prefix).slice(0, 8).forEach(x => items.push({ k: "local", w: x }));
      const wantIO = /^(in|out|sbi|cbi|sbic|sbis|lds|sts)$/i.test(mn || "");
      if (prefix.length >= 1) Object.keys(DEF).filter(k => k.startsWith(P) && !/ADDR$/.test(k) && (wantIO ? true : true)).sort((a, b) => a.length - b.length).slice(0, 10).forEach(k => items.push({ k: "bi", w: k }));
      if (/^r\d?$/i.test(prefix)) [...Array(32).keys()].map(i => "r" + i).filter(x => x.startsWith(prefix.toLowerCase())).slice(0, 8).forEach(x => items.unshift({ k: "bi", w: x }));
      Object.keys(FUNCS).filter(k => k.startsWith(P) && prefix.length >= 2).slice(0, 4).forEach(k => items.push({ k: "bi", w: k.toLowerCase() }));
    }
    if (!items.length || (items.length === 1 && items[0].w.toLowerCase() === prefix.toLowerCase())) return null;
    return { prefix, items: items.slice(0, 14) };
  }
  function docFor(src, pos) {
    const ls = src.lastIndexOf("\n", pos - 1) + 1, le = src.indexOf("\n", pos), line = src.slice(ls, le < 0 ? undefined : le);
    const m = /^\s*(?:[A-Za-z_]\w*:\s*)?([A-Za-z]+)\b/.exec(stripComments([line])[0]);
    if (!m) return null;
    const mn = m[1].toLowerCase();
    const d = DOC[mn];
    if (!d || !T[mn]) return null;
    return { mn: mn.toUpperCase(), syntax: d[0], text: d[1], op: d[2], flags: d[3], cycles: d[4] };
  }
  return { assemble, hex, highlight, suggest, docFor, evaluate, DEF, IO_NAMES, VEC_NAMES, DOC, MNEMONICS, TWO, INCLUDES };
})();
