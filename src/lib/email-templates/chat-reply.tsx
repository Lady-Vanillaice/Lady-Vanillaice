import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  text?: string
  link?: string
  lang?: 'de' | 'en'
}

const Email = ({ name, text, link, lang }: Props) => {
  const en = lang === 'en'
  return (
    <Html lang={en ? 'en' : 'de'} dir="ltr">
      <Head />
      <Preview>{en ? 'You have a new reply in the chat' : 'Du hast eine neue Antwort im Chat'}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>Lady Vanilla Ice</Heading>
          <Text style={lead}>{name ? (en ? `Hello ${name},` : `Hallo ${name},`) : (en ? 'Hello,' : 'Hallo,')}</Text>
          <Text style={p}>{en ? 'I have replied to you in the chat on my website:' : 'ich habe dir im Chat auf meiner Website geantwortet:'}</Text>
          <Section style={card}>
            {(text ?? '').split(/\n{2,}/).map((para, i) => (
              <Text key={i} style={{ ...p, whiteSpace: 'pre-wrap', margin: '0 0 8px' }}>{para}</Text>
            ))}
          </Section>
          {link ? (
            <Section style={{ textAlign: 'center' as const, margin: '18px 0' }}>
              <Button href={link} style={btn}>{en ? 'Open chat & reply' : 'Chat öffnen & antworten'}</Button>
            </Section>
          ) : null}
          <Text style={small}>{en ? 'Please reply in the chat, not to this e-mail.' : 'Bitte antworte im Chat, nicht auf diese E-Mail.'}</Text>
          <Text style={signature}>— Lady Vanilla Ice</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => data?.lang === 'en' ? 'New reply in the chat – Lady Vanilla Ice' : 'Neue Antwort im Chat – Lady Vanilla Ice',
  displayName: 'Chat – Antwort an Gast',
  previewData: { name: 'M.', text: 'Danke für deine Nachricht. Am Freitag hätte ich ab 18 Uhr Zeit.', link: 'https://www.lady-vanillaice.com/?chat=0123456789abcdef0123456789abcdef', lang: 'de' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const lead = { fontSize: 17, lineHeight: '26px', margin: '0 0 14px' }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const small = { fontSize: 12, lineHeight: '18px', margin: '0 0 14px', color: '#7a6a55' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '16px 20px 8px', borderRadius: 2, margin: '8px 0 18px' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }
const btn = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 22px', fontSize: 14, letterSpacing: 1, textDecoration: 'none', borderRadius: 2, display: 'inline-block' }
