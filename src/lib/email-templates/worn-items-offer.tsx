import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { hello, t, type EmailLang } from './lang'

interface Props {
  lang?: EmailLang
  name?: string
  price?: number
  text?: string
}

const EMAIL_ADDRESS = 'Lady-vanillaice@gmx.net'
const WHATSAPP_NUMBER = '+4915170568230'
const WHATSAPP_LINK = 'https://wa.me/4915170568230'

const Email = ({ lang, name, price, text }: Props) => (
  <Html lang={lang ?? 'de'} dir="ltr">
    <Head />
    <Preview>{t(lang, 'Mein Angebot für deine Anfrage', 'My offer for your request')}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={lead}>{hello(lang, name)}</Text>
        <Text style={p}>{t(lang, 'danke für deine Anfrage zu meiner getragenen Wäsche.', 'thank you for your request about my worn items.')}</Text>
        {(text ?? '').split(/\n{2,}/).map((para, i) => (
          <Text key={i} style={{ ...p, whiteSpace: 'pre-wrap' }}>{para}</Text>
        ))}
        <Section style={card}>
          <Text style={priceRow}>{t(lang, 'Mein Preis für dich:', 'My price for you:')} <strong>{price} €</strong></Text>
        </Section>
        <Text style={p}>{t(lang, 'Wenn du einverstanden bist, antworte mir kurz per E-Mail oder WhatsApp – dann bekommst du die Zahlungsinfos.', 'If you agree, send me a short reply by e-mail or WhatsApp – then you will get the payment details.')}</Text>
        <Section style={{ textAlign: 'center' as const, margin: '18px 0 8px' }}>
          <Button href={`mailto:${EMAIL_ADDRESS}`} style={btn}>✉ {EMAIL_ADDRESS}</Button>
        </Section>
        <Section style={{ textAlign: 'center' as const, margin: '0 0 18px' }}>
          <Button href={WHATSAPP_LINK} style={btnOutline}>WhatsApp: {WHATSAPP_NUMBER}</Button>
        </Section>
        <Text style={signature}>— Lady Vanilla Ice</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => t(data?.lang, 'Dein Angebot: Getragene Wäsche – Lady Vanilla Ice', 'Your offer: worn items – Lady Vanilla Ice'),
  displayName: 'Getragene Wäsche – Preisvorschlag (Gast)',
  previewData: { name: 'M.', price: 60, text: 'Den schwarzen String trage ich gerne 2 Tage für dich. Socken habe ich gerade nicht.' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const lead = { fontSize: 17, lineHeight: '26px', margin: '0 0 14px' }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2, margin: '8px 0 18px' }
const priceRow = { fontSize: 17, lineHeight: '26px', margin: 0, color: '#2a2018' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }
const btn = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 22px', fontSize: 14, letterSpacing: 1, textDecoration: 'none', borderRadius: 2, display: 'inline-block' }
const btnOutline = { backgroundColor: '#ffffff', color: '#7a5c33', padding: '12px 22px', fontSize: 14, letterSpacing: 1, textDecoration: 'none', border: '1px solid #b8945f', borderRadius: 2, display: 'inline-block' }
