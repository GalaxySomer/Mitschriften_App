"use strict";

/* ================= AVR-Beispiele ================= */
const AVR_EXAMPLES = [
  ["Grundgerüst", `; ATmega328P (Arduino Uno), 16 MHz
.include "m328pdef.inc"

.org 0x0000
    rjmp reset              ; Reset-Vektor

.org INT_VECTORS_SIZE
reset:
    ldi r16, high(RAMEND)   ; Stapelzeiger einrichten
    out SPH, r16
    ldi r16, low(RAMEND)
    out SPL, r16

main:
    ; dein Programm
    rjmp main
`],
  ["LED blinken (Warteschleife)", `; LED „L“ an Pin 13 (PB5) blinkt mit Warteschleife
.include "m328pdef.inc"

.def temp = r16

.org 0x0000
    rjmp reset

reset:
    ldi temp, high(RAMEND)
    out SPH, temp
    ldi temp, low(RAMEND)
    out SPL, temp
    sbi DDRB, DDB5          ; PB5 als Ausgang

loop:
    sbi PINB, PINB5         ; 1 in PINx schaltet den Pin um
    rcall warte
    rjmp loop

; etwa 250 ms bei 16 MHz
warte:
    ldi r18, 21
w1: ldi r19, 255
w2: ldi r20, 255
w3: dec r20
    brne w3
    dec r19
    brne w2
    dec r18
    brne w1
    ret
`],
  ["LED blinken mit Timer1-Interrupt", `; Timer1 im CTC-Modus: jede Sekunde ein Interrupt, der die LED umschaltet
.include "m328pdef.inc"

.org 0x0000
    rjmp reset
.org OC1Aaddr               ; Timer1 Compare-Match A
    rjmp timer1_compa

.org INT_VECTORS_SIZE
reset:
    ldi r16, high(RAMEND)
    out SPH, r16
    ldi r16, low(RAMEND)
    out SPL, r16

    sbi DDRB, DDB5          ; LED-Pin als Ausgang

    ; 16 MHz / 1024 = 15625 Takte pro Sekunde → OCR1A = 15624
    ldi r16, high(15624)
    sts OCR1AH, r16         ; erst das High-Byte schreiben
    ldi r16, low(15624)
    sts OCR1AL, r16
    ldi r16, (1<<WGM12) | (1<<CS12) | (1<<CS10)   ; CTC, Vorteiler 1024
    sts TCCR1B, r16
    ldi r16, (1<<OCIE1A)
    sts TIMSK1, r16
    sei

main:
    rjmp main               ; alles Weitere passiert im Interrupt

timer1_compa:
    sbi PINB, PINB5
    reti
`],
  ["Serielle Ausgabe (9600 Baud)", `; Text über USART0 senden (Serieller Monitor, 9600 Baud)
.include "m328pdef.inc"

.equ F_CPU = 16000000
.equ BAUD  = 9600
.equ UBRR_WERT = F_CPU / 16 / BAUD - 1

.org 0x0000
    rjmp reset

reset:
    ldi r16, high(RAMEND)
    out SPH, r16
    ldi r16, low(RAMEND)
    out SPL, r16

    ldi r16, high(UBRR_WERT)
    sts UBRR0H, r16
    ldi r16, low(UBRR_WERT)
    sts UBRR0L, r16
    ldi r16, (1<<TXEN0)
    sts UCSR0B, r16
    ldi r16, (1<<UCSZ01) | (1<<UCSZ00)   ; 8N1
    sts UCSR0C, r16

    ldi ZL, low(2*text)     ; Z zeigt auf den Text im Flash (Byteadresse)
    ldi ZH, high(2*text)
naechstes:
    lpm r17, Z+
    tst r17
    breq fertig
    rcall senden
    rjmp naechstes
fertig:
    rjmp fertig

senden:
    lds r18, UCSR0A
    sbrs r18, UDRE0         ; warten, bis der Sendepuffer frei ist
    rjmp senden
    sts UDR0, r17
    ret

text: .db "Hallo vom ATmega328P!", 13, 10, 0
`],
  ["Taster an D2 schaltet LED", `; Taster an D2 (PD2) gegen GND, interner Pull-up; LED an D13 (PB5)
; Im Simulator: Fenster I/O → Pins → PD2 anklicken, um den Taster zu drücken
.include "m328pdef.inc"

.org 0x0000
    rjmp reset

reset:
    sbi DDRB, DDB5          ; LED als Ausgang
    cbi DDRD, DDD2          ; PD2 als Eingang
    sbi PORTD, PORTD2       ; Pull-up an

loop:
    sbic PIND, PIND2        ; gedrückt = 0
    rjmp aus
    sbi PORTB, PORTB5
    rjmp loop
aus:
    cbi PORTB, PORTB5
    rjmp loop
`],
  ["Lauflicht an D8 bis D11", `; Vier LEDs an D8–D11 (PB0–PB3), je mit 220-Ω-Vorwiderstand nach GND
; Ein Licht läuft von links nach rechts, alle 150 ms einen Schritt weiter
.include "m328pdef.inc"

.org 0x0000
    rjmp reset

reset:
    ldi r16, high(RAMEND)
    out SPH, r16
    ldi r16, low(RAMEND)
    out SPL, r16
    ldi r16, 0b00001111     ; PB0–PB3 als Ausgang
    out DDRB, r16
    ldi r17, 0b00000001     ; Startmuster: erste LED

loop:
    out PORTB, r17
    rcall warte150
    lsl r17                 ; eine Stelle weiter
    cpi r17, 0b00010000     ; über die vierte hinaus?
    brne loop
    ldi r17, 0b00000001
    rjmp loop

; ungefähr 150 ms bei 16 MHz
warte150:
    ldi r18, 13
w1: ldi r19, 240
w2: ldi r20, 255
w3: dec r20
    brne w3
    dec r19
    brne w2
    dec r18
    brne w1
    ret
`],
  ["Poti an A0 dimmt LED an D6", `; Potentiometer an A0 (Schleifer), Enden an GND und 5V
; LED an D6 (OC0A) mit 220 Ω: Timer0 erzeugt PWM, die Helligkeit folgt dem Poti
.include "m328pdef.inc"

.org 0x0000
    rjmp reset

reset:
    sbi DDRD, DDD6                          ; D6 als Ausgang
    ldi r16, (1<<COM0A1)|(1<<WGM01)|(1<<WGM00)
    out TCCR0A, r16                         ; Fast-PWM, nicht invertiert
    ldi r16, (1<<CS01)|(1<<CS00)
    out TCCR0B, r16                         ; Vorteiler 64 → ca. 980 Hz
    ldi r16, (1<<REFS0)|(1<<ADLAR)          ; Referenz AVcc, Ergebnis linksbündig, Kanal 0
    sts ADMUX, r16
    ldi r16, (1<<ADEN)|(1<<ADPS2)|(1<<ADPS1)|(1<<ADPS0)
    sts ADCSRA, r16                         ; ADC an, Takt 125 kHz

loop:
    lds r16, ADCSRA
    ori r16, (1<<ADSC)                      ; Messung starten
    sts ADCSRA, r16
warten:
    lds r16, ADCSRA
    sbrc r16, ADSC                          ; fertig, wenn ADSC wieder 0 ist
    rjmp warten
    lds r17, ADCH                           ; obere 8 Bit des Messwerts
    out OCR0A, r17                          ; als Helligkeit
    rjmp loop
`],
  ["Summer an D8, Taster an D2", `; Taster an D2 gegen GND (interner Pull-up), Summer an D8 gegen GND
; Solange der Taster gedrückt ist, piept der Summer mit etwa 1 kHz
.include "m328pdef.inc"

.org 0x0000
    rjmp reset

reset:
    sbi DDRB, DDB0          ; D8 als Ausgang (Summer)
    cbi DDRD, DDD2          ; D2 als Eingang
    sbi PORTD, PORTD2       ; Pull-up an

loop:
    sbic PIND, PIND2        ; gedrückt = 0
    rjmp still
    sbi PINB, PINB0         ; Summer-Pin umschalten
    rcall halbwelle
    rjmp loop
still:
    cbi PORTB, PORTB0
    rjmp loop

; etwa 0,5 ms warten → Ton ca. 1 kHz
halbwelle:
    ldi r18, 11
h1: ldi r19, 240
h2: dec r19
    brne h2
    dec r18
    brne h1
    ret
`],
  ["Rechnen: 16-Bit-Addition", `; 16-Bit-Addition: r25:r24 = r25:r24 + r23:r22
.include "m328pdef.inc"

    ldi r24, low(1000)
    ldi r25, high(1000)
    ldi r22, low(2345)
    ldi r23, high(2345)
    add r24, r22            ; erst die unteren Bytes …
    adc r25, r23            ; … dann die oberen mit Übertrag
    ; Ergebnis 3345 = 0x0D11
ende:
    rjmp ende
`],
  ["Vorlage Vorlesung (init.inc)", `; Vorlage der Vorlesung: init.inc legt den Stapel an und bringt waitMs mit
.include "m328pdef.inc"
.include "init.inc"             ; Stapel anlegen, Unterprogramm waitMs

            sbi     DDRB,DDB5       ; Pin 13 (LED L) als Ausgang
haupt:      sbi     PINB,PINB5      ; LED umschalten
            ldi     r20,50          ; 50 x waitMs warten
warte:      rcall   waitMs
            dec     r20
            brne    warte
            rjmp    haupt
`]
];
