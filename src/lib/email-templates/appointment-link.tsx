import React from 'react'
import { Button, Section, Text } from '@react-email/components'
import { t, type EmailLang } from './lang'
import { missingInfoText, type MissingInfo } from '../countdown-share'
import { countdownPending } from '../personal-message-text'

/** Kasten mit dem Link zur Termin-Seite (Countdown, Ort, Aufgaben, Chat). pending: Anzahlung offen, dort stehen dann nur die Tage. */
export const AppointmentLink = ({ url, lang, pending = false, missing }: { url?: string; lang?: EmailLang; pending?: boolean; missing?: MissingInfo }) =>
  url ? (
    <Section style={box}>
      <Text style={title}>{t(lang, '⏳ Dein Countdown läuft', '⏳ Your countdown is running')}</Text>
      <Text style={text}>{pending ? countdownPending(lang) : t(lang, 'Freu dich schon auf mich: Hier siehst du, wie lange du noch warten musst, dazu Uhrzeit, Ort und alles, was du bis dahin erledigen sollst. Dort kannst du mir auch schreiben und deinen Termin am Vortag bestätigen.', 'Start looking forward to me: here you can see how much longer you have to wait, plus the time, the place and everything you need to do until then. You can also write to me there and confirm your appointment the day before.')}</Text>
      {missing?.length ? <Text style={ask}>{missingInfoText(missing, lang)}</Text> : null}
      <Button href={url} style={btn}>{t(lang, 'Countdown ansehen', 'See the countdown')}</Button>
    </Section>
  ) : null

const box = { backgroundColor: '#faf7f2', border: '2px solid #b8945f', padding: '18px 20px', borderRadius: 2, margin: '20px 0', textAlign: 'center' as const }
const title = { fontSize: 16, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }
const text = { fontSize: 14, lineHeight: '22px', margin: '0 0 14px', color: '#2a2018' }
const ask = { ...text, fontWeight: 700 as const, color: '#7a5c33' }
const btn = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 22px', fontSize: 14, letterSpacing: 1, textDecoration: 'none', borderRadius: 2, display: 'inline-block' }
