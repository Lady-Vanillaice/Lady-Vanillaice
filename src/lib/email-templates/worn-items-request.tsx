import React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  email?: string | null
  whatsapp?: string | null
  items?: string
  color?: string | null
  material?: string | null
  wishes?: string
}

const Email = ({ name, email, whatsapp, items, color, material, wishes }: Props) => (
  <Html lang="de" dir="ltr">
    <Head />
    <Preview>Neue Anfrage für getragene Wäsche</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Neue Anfrage: Getragene Wäsche</Heading>
        <Section style={card}>
          <Text style={row}><strong style={label}>Name:</strong> {name}</Text>
          {whatsapp ? <Text style={row}><strong style={label}>WhatsApp:</strong> {whatsapp}</Text> : null}
          {email ? <Text style={row}><strong style={label}>E-Mail:</strong> {email}</Text> : null}
          {items ? <Text style={row}><strong style={label}>Interesse an:</strong> {items}</Text> : null}
          {color ? <Text style={row}><strong style={label}>Farbe:</strong> {color}</Text> : null}
          {material ? <Text style={row}><strong style={label}>Material:</strong> {material}</Text> : null}
          <Text style={{ ...row, whiteSpace: 'pre-wrap' }}><strong style={label}>Wünsche:</strong> {wishes}</Text>
        </Section>
        <Text style={p}>Im Admin-Bereich unter „Getragene Wäsche“ kannst du den Preisvorschlag schicken. Sobald bezahlt ist, auf „Bezahlt“ tippen – dann landet es im Kassenbuch.</Text>
        <Section style={{ marginTop: 22 }}>
          <Button href="https://www.lady-vanillaice.com/admin/waesche" style={button}>
            Anfrage öffnen
          </Button>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  to: 'info@herzblutmadl.com',
  subject: (d: Record<string, any>) => `Getragene Wäsche: Anfrage von ${d.name ?? 'Gast'}`,
  displayName: 'Getragene Wäsche – Anfrage (Admin)',
  previewData: { name: 'Gast A', whatsapp: '+49 151 23456789', email: 'gast@example.com', items: 'Höschen, Nylons / Strumpfhose', color: 'Schwarz', material: 'Spitze', wishes: 'Schwarzer String, 2 Tage getragen.' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 22, color: '#b8945f', margin: '0 0 16px', fontWeight: 400 }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 18px' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2, marginBottom: 18 }
const row = { fontSize: 15, lineHeight: '24px', margin: '4px 0', color: '#2a2018' }
const label = { color: '#7a5c33', fontWeight: 600 as const }
const button = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 20px', fontSize: 14, textDecoration: 'none' }
