import React from 'react'
import { Button, Section, Text } from '@react-email/components'

/** Kasten mit dem Link zur Termin-Seite (Countdown, Ort, Aufgaben, Chat). */
export const AppointmentLink = ({ url }: { url?: string }) =>
  url ? (
    <Section style={box}>
      <Text style={title}>⏳ Dein Countdown läuft</Text>
      <Text style={text}>Freu dich schon auf mich: Hier siehst du, wie lange du noch warten musst, dazu Uhrzeit, Ort und alles, was du bis dahin erledigen sollst. Dort kannst du mir auch schreiben und deinen Termin am Vortag bestätigen.</Text>
      <Button href={url} style={btn}>Countdown ansehen</Button>
    </Section>
  ) : null

const box = { backgroundColor: '#faf7f2', border: '2px solid #b8945f', padding: '18px 20px', borderRadius: 2, margin: '20px 0', textAlign: 'center' as const }
const title = { fontSize: 16, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }
const text = { fontSize: 14, lineHeight: '22px', margin: '0 0 14px', color: '#2a2018' }
const btn = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 22px', fontSize: 14, letterSpacing: 1, textDecoration: 'none', borderRadius: 2, display: 'inline-block' }
