import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Text } from '@react-email/components'
import { ChatBox } from './chat-box'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  /** Worum es geht, z. B. „Keyholding“. Leer = der Gast hat direkt im Chat geschrieben. */
  topic?: string
  link?: string
  lang?: 'de' | 'en'
}

const Email = ({ name, topic, link, lang }: Props) => {
  const en = lang === 'en'
  return (
    <Html lang={en ? 'en' : 'de'} dir="ltr">
      <Head />
      <Preview>{en ? 'Here is your personal chat link' : 'Hier ist dein persönlicher Chat-Link'}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>Lady Vanilla Ice</Heading>
          <Text style={lead}>{name ? (en ? `Hello ${name},` : `Hallo ${name},`) : (en ? 'Hello,' : 'Hallo,')}</Text>
          <Text style={p}>
            {topic
              ? (en ? `your request (${topic}) has reached me. Thank you.` : `danke, deine Anfrage (${topic}) ist bei mir angekommen.`)
              : (en ? 'thank you, your message has reached me. With this link you can get back to our chat at any time, on any device.' : 'danke, deine Nachricht ist bei mir angekommen. Mit diesem Link kommst du jederzeit und auf jedem Gerät wieder in unseren Chat.')}
          </Text>
          <ChatBox url={link} lang={lang} />
          <Text style={small}>{en ? 'Please reply in the chat, not to this e-mail.' : 'Bitte antworte im Chat, nicht auf diese E-Mail.'}</Text>
          <Text style={signature}>— Lady Vanilla Ice</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => data?.lang === 'en' ? 'Your personal chat link – Lady Vanilla Ice' : 'Dein persönlicher Chat-Link – Lady Vanilla Ice',
  displayName: 'Chat – Link für den Gast',
  previewData: { name: 'M.', topic: 'Keyholding', link: 'https://www.lady-vanillaice.com/?chat=0123456789abcdef0123456789abcdef', lang: 'de' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const lead = { fontSize: 17, lineHeight: '26px', margin: '0 0 14px' }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const small = { fontSize: 12, lineHeight: '18px', margin: '0 0 14px', color: '#7a6a55' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }
