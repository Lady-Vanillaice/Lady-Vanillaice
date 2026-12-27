import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  dateLabel?: string
  clients?: Array<{ kunde: string; paket: string; idee?: string; waLink?: string; way?: 'whatsapp' | 'sms' | 'email' }>
}

const Email = ({ dateLabel, clients = [] }: Props) => (
  <Html lang="de" dir="ltr">
    <Head />
    <Preview>Heute Aufgaben / Nachrichten für deine Kunden schreiben</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Heute bist du dran</Heading>
        <Text style={p}>
          {dateLabel ? `${dateLabel}: ` : ''}Bitte schreib heute eine Aufgabe bzw. Nachricht für:
        </Text>
        <Section style={card}>
          {clients.map((c, i) => (
            <React.Fragment key={`${c.kunde}-${i}`}>
            <Text style={row}>
              <strong style={label}>{c.kunde}</strong> · {c.paket}
              {c.idee ? <><br /><span style={{ whiteSpace: 'pre-wrap', color: '#5a4630' }}>{c.idee}</span></> : null}
            </Text>
            {c.waLink ? <Button href={c.waLink} style={waButton}>{c.way === 'sms' ? 'SMS' : c.way === 'email' ? 'E-Mail' : 'WhatsApp'} an {c.kunde.split(' ')[0]}</Button> : null}
            </React.Fragment>
          ))}
        </Section>
        <Section style={{ marginTop: 22 }}>
          <Button href="https://www.lady-vanillaice.com/admin/terminplan" style={button}>
            Terminplan öffnen
          </Button>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  to: 'info@herzblutmadl.com',
  subject: (d: Record<string, any>) => {
    const n = Array.isArray(d.clients) ? d.clients.length : 0
    return `Heute schreiben: ${n === 1 ? d.clients[0].kunde : `${n} Kunden`}`
  },
  displayName: 'Aufgaben- & Vorbereitungs-Erinnerung (Admin)',
  previewData: {
    dateLabel: 'Montag, 07.12.2026',
    clients: [
      { kunde: 'Sklave A', paket: 'Premium', idee: 'Foto vom geputzten Bad schicken' },
      { kunde: 'Sklave B', paket: 'Basis' },
      { kunde: 'Gast C', paket: 'Vorbereitung Plus (2 Nachrichten pro Woche) · Session am 18.12.2026', idee: 'Sprachnachricht: Was dich erwartet', waLink: 'https://wa.me/?text=Hallo' },
    ],
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 22, color: '#b8945f', margin: '0 0 16px', fontWeight: 400 }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 18px' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2 }
const row = { fontSize: 15, lineHeight: '24px', margin: '4px 0', color: '#2a2018' }
const label = { color: '#7a5c33', fontWeight: 600 as const }
const waButton = { backgroundColor: '#1f8f4e', color: '#ffffff', padding: '10px 18px', fontSize: 14, textDecoration: 'none', margin: '4px 0 16px' }
const button = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 20px', fontSize: 14, textDecoration: 'none' }
