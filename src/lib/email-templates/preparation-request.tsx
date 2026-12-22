import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  phone?: string
  email?: string | null
  sessionLabel?: string
  paket?: string
  preis?: number
  days?: number
  message?: string | null
}

const Email = ({ name, phone, email, sessionLabel, paket, preis, days, message }: Props) => (
  <Html lang="de" dir="ltr">
    <Head />
    <Preview>Neue Anfrage für eine Vorbereitung</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Neue Vorbereitungs-Anfrage</Heading>
        <Text style={p}>Jemand möchte eine Vorbereitung zu einer schon gebuchten Session dazubuchen:</Text>
        <Section style={card}>
          <Text style={row}><strong style={label}>Name:</strong> {name}</Text>
          <Text style={row}><strong style={label}>WhatsApp:</strong> {phone}</Text>
          {email ? <Text style={row}><strong style={label}>E-Mail:</strong> {email}</Text> : null}
          <Text style={row}><strong style={label}>Session am:</strong> {sessionLabel}{typeof days === 'number' ? ` (noch ${days} Tage)` : ''}</Text>
          <Text style={row}><strong style={label}>Paket:</strong> {paket}</Text>
          <Text style={row}><strong style={label}>Preis:</strong> {preis} €</Text>
          {message ? <Text style={{ ...row, whiteSpace: 'pre-wrap' }}><strong style={label}>Nachricht:</strong> {message}</Text> : null}
        </Section>
        <Text style={p}>Schick die Zahlungsaufforderung. Sobald bezahlt ist, im Terminplan bei „Vorbereitung“ auf „Bezahlt“ tippen – dann startet die Vorbereitung und es landet im Kassenbuch.</Text>
        <Section style={{ marginTop: 22 }}>
          <Button href="https://www.lady-vanillaice.com/admin/vorbereitung" style={button}>
            Vorbereitung öffnen
          </Button>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  to: 'info@herzblutmadl.com',
  subject: (d: Record<string, any>) => `Vorbereitungs-Anfrage: ${d.name ?? 'Gast'} · ${d.preis ?? ''} €`,
  displayName: 'Vorbereitungs-Anfrage (Admin)',
  previewData: {
    name: 'Gast A', phone: '+49 151 23456789', email: 'gast@example.com', sessionLabel: '30.01.2027',
    paket: 'Plus (2 Nachrichten pro Woche)', preis: 120, days: 10, message: 'Freue mich!',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 22, color: '#b8945f', margin: '0 0 16px', fontWeight: 400 }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 18px' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2, marginBottom: 18 }
const row = { fontSize: 15, lineHeight: '24px', margin: '4px 0', color: '#2a2018' }
const label = { color: '#7a5c33', fontWeight: 600 as const }
const button = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 20px', fontSize: 14, textDecoration: 'none' }
