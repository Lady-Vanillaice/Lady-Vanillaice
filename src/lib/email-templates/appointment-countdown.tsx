import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { missingInfoText, type MissingInfo } from '../countdown-share'
import { hello, t, type EmailLang } from './lang'

interface Props {
  lang?: EmailLang
  appointmentUrl?: string
  missingInfo?: MissingInfo
  guestName?: string
  wishDate?: string
  duration?: string
}

const Email = ({ lang, guestName, wishDate, duration, appointmentUrl, missingInfo }: Props) => (
  <Html lang={lang ?? 'de'} dir="ltr">
    <Head />
    <Preview>{t(lang, 'Dein Termin steht fest. Ab jetzt läuft dein Countdown.', 'Your appointment is set. Your countdown starts now.')}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={p}>{hello(lang, guestName)}</Text>
        <Text style={p}>{t(lang, 'dein Termin steht fest, und ab jetzt läuft die Zeit. Du darfst dich schon auf mich freuen.', 'your appointment is set, and the clock is ticking. You may start looking forward to me.')}</Text>
        <Section style={card}>
          {wishDate ? <Text style={row}><strong style={label}>{t(lang, 'Termin', 'Appointment')}:</strong> {wishDate}</Text> : null}
          {duration ? <Text style={row}><strong style={label}>{t(lang, 'Dauer', 'Duration')}:</strong> {duration}</Text> : null}
        </Section>
        {appointmentUrl ? (
          <Section style={box}>
            <Text style={title}>{t(lang, '⏳ Dein Countdown läuft', '⏳ Your countdown is running')}</Text>
            <Text style={text}>{t(lang, 'Sieh nach, wie lange du noch auf mich warten musst. Dort stehen auch Uhrzeit, Ort und alles, was du bis dahin erledigen sollst. Schreiben kannst du mir da ebenfalls.', 'See how much longer you have to wait for me. You will also find the time, the place and everything you need to do until then. You can write to me there as well.')}</Text>
            {missingInfo?.length ? <Text style={ask}>{missingInfoText(missingInfo, lang)}</Text> : null}
            <Button href={appointmentUrl} style={btn}>{t(lang, 'Countdown ansehen', 'See the countdown')}</Button>
          </Section>
        ) : null}
        <Text style={p}>{t(lang, 'Bis bald.', 'See you soon.')}</Text>
        <Text style={signature}>— Lady Vanilla Ice</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => t(data?.lang, 'Dein Termin steht: Der Countdown läuft — Lady Vanilla Ice', 'Your appointment is set: the countdown is running — Lady Vanilla Ice'),
  displayName: 'Termin fix: Countdown',
  previewData: {
    guestName: 'M.',
    wishDate: 'Samstag, 22.08.2026 um 18:00 Uhr',
    duration: '120 Minuten',
    appointmentUrl: 'https://www.lady-vanillaice.com/termin/beispiel',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px' }
const card = { backgroundColor: '#faf7f2', padding: '16px 20px', borderRadius: 2, margin: '8px 0 20px' }
const row = { fontSize: 14, lineHeight: '22px', margin: '0 0 4px' }
const label = { color: '#7a5c33' }
const box = { backgroundColor: '#1a1410', border: '2px solid #b8945f', padding: '24px 20px', borderRadius: 2, margin: '20px 0', textAlign: 'center' as const }
const title = { fontSize: 20, color: '#e3c792', margin: '0 0 10px' }
const text = { fontSize: 14, lineHeight: '22px', margin: '0 0 18px', color: '#f3e9d7' }
const ask = { ...text, fontWeight: 700 as const, color: '#e3c792' }
const btn = { backgroundColor: '#b8945f', color: '#ffffff', padding: '13px 24px', fontSize: 15, letterSpacing: 1, textDecoration: 'none', borderRadius: 2, display: 'inline-block' }
const signature = { fontSize: 15, margin: '20px 0 0', color: '#7a5c33' }
