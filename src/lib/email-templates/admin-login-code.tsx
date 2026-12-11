import React from 'react'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props { code?: string; minutes?: number }

const Email = ({ code, minutes }: Props) => (
  <Html lang="de" dir="ltr">
    <Head />
    <Preview>Dein Admin-Code: {code ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={p}>Dein Code für den Admin-Bereich:</Text>
        <Section style={card}>
          <Text style={codeStyle}>{code}</Text>
        </Section>
        <Text style={p}>Der Code gilt {minutes ?? 10} Minuten.</Text>
        <Text style={warn}>Du hast dich gerade nicht angemeldet? Dann kennt jemand dein Passwort. Ändere es bitte sofort.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => `Dein Admin-Code: ${data?.code ?? ''}`,
  displayName: 'Admin – Login-Code (2-Faktor)',
  previewData: { code: '482913', minutes: 10 },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const warn = { fontSize: 13, lineHeight: '20px', margin: '18px 0 0', color: '#8a2b2b' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2, margin: '8px 0 18px', textAlign: 'center' as const }
const codeStyle = { fontSize: 34, letterSpacing: 10, margin: 0, color: '#2a2018', fontFamily: 'Menlo, Consolas, monospace' }
