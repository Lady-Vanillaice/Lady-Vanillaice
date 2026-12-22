import React from 'react'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'
import { AppointmentLink } from './appointment-link'

const PAYPAL_ADDRESS = 'info@herzblutmadl.com'

interface Props {
  appointmentUrl?: string
  guestName?: string
  wishDate?: string
  duration?: string
  totalAmount?: string
  depositAmount?: string
  restAmount?: string
  priceItems?: Array<{ label: string; amount: string }>
  confirmationNote?: string
  depositPending?: boolean
  depositPaid?: boolean
  depositPartnerName?: string
  depositPartnerEmail?: string
  depositPartnerAmount?: string
  depositPartnerPayment?: string
}

const Email = ({ guestName, wishDate, duration, totalAmount, depositAmount, restAmount, confirmationNote, depositPending, depositPaid, depositPartnerName, depositPartnerEmail, depositPartnerAmount, depositPartnerPayment, priceItems, appointmentUrl }: Props) => (
  <Html lang="de" dir="ltr">
    <Head />
    <Preview>
      {depositPending && !depositPaid
        ? 'Dein Termin ist reserviert – bitte Anzahlung überweisen.'
        : 'Dein Termin ist bestätigt.'}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={lead}>
          {guestName ? `Hallo ${guestName},` : 'Hallo,'}
        </Text>

        {confirmationNote ? (
          <>
            <Heading as="h2" style={h2}>Persönliche Nachricht</Heading>
            <Section style={card}>
              <Text style={{ ...p, whiteSpace: 'pre-wrap', margin: 0 }}>{confirmationNote}</Text>
            </Section>
          </>
        ) : null}

        {depositPending && !depositPaid ? (
          <Section style={depositCard}>
            <Text style={depositTitle}>💳 Anzahlung nötig</Text>
            <Text style={depositText}>
              Dein Termin ist erst fest gebucht, wenn deine Anzahlung
              {depositAmount ? <> von <strong>{depositAmount}</strong></> : null} bei mir eingegangen ist.
            </Text>
            <Text style={depositText}>
              Bitte überweise meinen Anteil zeitnah via PayPal an <strong>{PAYPAL_ADDRESS}</strong>.
            </Text>
            <Text style={depositWarn}>
              ⏳ Ohne Anzahlung wird der Zeitslot nach 24 Stunden automatisch wieder freigegeben.
            </Text>
          </Section>
        ) : null}

        {depositPending && !depositPaid && (depositPartnerName || depositPartnerAmount || depositPartnerPayment || depositPartnerEmail) ? (
          <Section style={duoCard}>
            <Text style={duoTitle}>💎 Duo-Termin — Anzahlung geteilt</Text>
            <Text style={p}>
              Ein Teil der Anzahlung geht an {depositPartnerName || 'meine Kollegin'}.
            </Text>
            {depositPartnerAmount ? (
              <Text style={p}><strong>Anteil:</strong> {depositPartnerAmount}</Text>
            ) : null}
            {depositPartnerPayment || depositPartnerEmail ? (
              <Text style={p}>
                <strong>Zahlung:</strong> {depositPartnerPayment || depositPartnerEmail}
              </Text>
            ) : null}
          </Section>
        ) : null}

        <Heading as="h2" style={h2}>Deine Termindetails</Heading>
        <Section style={card}>
          {wishDate ? (
            <Text style={row}><strong style={label}>Datum & Uhrzeit:</strong> {wishDate}</Text>
          ) : null}
          {duration ? (
            <Text style={row}><strong style={label}>Dauer:</strong> {duration}</Text>
          ) : null}
          {totalAmount ? (
            priceItems && priceItems.length > 0 ? (
              <>
                {priceItems.map((item, i) => (
                  <PriceRow key={i} name={item.label} amount={item.amount} />
                ))}
                <PriceRow name="Gesamtbetrag" amount={totalAmount} strong divider />
              </>
            ) : (
              <PriceRow name="Gesamtpreis" amount={totalAmount} strong />
            )
          ) : null}
          {depositAmount ? (
            <PriceRow name="Anzahlung" amount={depositAmount} />
          ) : null}
          {restAmount ? (
            <PriceRow name="Restbetrag (bar vor Ort)" amount={restAmount} />
          ) : null}
          {restAmount || depositPaid ? (
            <Text style={cashNote}>💶 Bitte bring den Restbetrag in bar zum Termin mit – Kartenzahlung ist vor Ort nicht möglich.</Text>
          ) : null}
        </Section>

        <AppointmentLink url={appointmentUrl} />

        <Hr style={hr} />

        <Section style={card}>
          {depositPending && !depositPaid ? (
            <Text style={{ ...highlight, margin: 0 }}>✔ Dein Termin ist für dich reserviert.</Text>
          ) : (
            <>
              <Text style={highlight}>✔ Dein Termin ist bestätigt.</Text>
              <Text style={{ ...p, margin: 0 }}>
                {depositPaid
                  ? 'Deine Anzahlung ist bei mir eingegangen – dein Platz gehört dir. Vielen Dank!'
                  : 'Dein Platz bei mir gehört dir.'}
              </Text>
            </>
          )}
          {depositPaid ? (
            <Text style={{ ...highlight, margin: '12px 0 0' }}>⚠️ Bitte bestätige mir deinen Termin am Vortag einmal kurz.</Text>
          ) : null}
        </Section>

        <Hr style={hr} />

        <Text style={p}>
          Wenn du möchtest, kannst du mir vor unserer Session noch deine Vorlieben und Tabus dalassen.
        </Text>
        <Text style={p}>
          Sei pünktlich – aber nicht zu früh.
        </Text>
        <Text style={p}>
          Ich freue mich auf dich – und auf das, was zwischen uns entsteht.
        </Text>

        <Text style={signature}>— Lady Vanilla Ice</Text>
        {depositPending && !depositPaid ? (
          <Text style={altPayNote}>
            Falls PayPal bei dir nicht klappt, geht zur Not auch eine Sofortüberweisung – schreib mir dafür einfach kurz eine Mail oder WhatsApp.
          </Text>
        ) : null}
      </Container>
    </Body>
  </Html>
)

const PriceRow = ({ name, amount, strong = false, divider = false }: { name: string; amount?: string; strong?: boolean; divider?: boolean }) => (
  <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: 'collapse' as const, margin: divider ? '8px 0 4px' : '4px 0', borderTop: divider ? '1px solid #ead9bf' : undefined }}>
    <tbody>
      <tr>
        <td style={{ ...row, margin: 0, padding: divider ? '8px 8px 0 0' : '0 8px 0 0', verticalAlign: 'top' as const }}><strong style={label}>{name}</strong></td>
        <td style={{ ...row, margin: 0, padding: divider ? '8px 0 0' : 0, textAlign: 'right' as const, whiteSpace: 'nowrap' as const, verticalAlign: 'top' as const, fontWeight: strong ? 700 : 400 }}>{amount}</td>
      </tr>
    </tbody>
  </table>
)

export const template = {
  component: Email,
  subject: 'Dein Termin ist bestätigt — Lady Vanilla Ice',
  displayName: 'Terminbestätigung (Gast)',
  previewData: {
    guestName: 'M.',
    wishDate: '2026-07-12 20:00',
    duration: '120 Minuten',
    totalAmount: '600 €',
    depositAmount: '300 €',
    restAmount: '300 €',
    confirmationNote: 'Ich freue mich auf dich!',
    depositPending: false,
    depositPaid: false,
  },
} satisfies TemplateEntry


const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const h2 = { fontSize: 14, letterSpacing: 2, textTransform: 'uppercase' as const, color: '#b8945f', margin: '24px 0 12px' }
const lead = { fontSize: 17, lineHeight: '26px', margin: '0 0 14px' }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const highlight = { fontSize: 15, lineHeight: '24px', margin: '0 0 10px', color: '#2a2018', fontStyle: 'italic' as const }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2 }
const row = { fontSize: 14, lineHeight: '22px', margin: '4px 0', color: '#2a2018' }
const label = { color: '#7a5c33', fontWeight: 600 as const }
const hr = { borderColor: '#ead9bf', margin: '28px 0' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }
const altPayNote = { fontSize: 11, lineHeight: '16px', margin: '28px 0 0', color: '#9a8a74', textAlign: 'center' as const }
const cashNote = { fontSize: 13, lineHeight: '20px', margin: '12px 0 0', paddingTop: 10, borderTop: '1px solid #ead9bf', color: '#7a5c33', fontStyle: 'italic' as const }
const barCard = { backgroundColor: '#fff6e0', border: '2px solid #b8945f', padding: '18px 20px', borderRadius: 2, margin: '16px 0' }
const barTitle = { fontSize: 16, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }
const barText = { fontSize: 15, lineHeight: '24px', margin: '0 0 6px', color: '#2a2018' }
const barTextSmall = { fontSize: 12, lineHeight: '18px', margin: 0, color: '#7a5c33', fontStyle: 'italic' as const }
const duoCard = { backgroundColor: '#f5ecd8', border: '2px dashed #b8945f', padding: '18px 20px', borderRadius: 2, margin: '16px 0' }
const depositCard = { backgroundColor: '#fdecec', border: '3px solid #8a2f2f', padding: '20px 22px', borderRadius: 4, margin: '20px 0' }
const depositTitle = { fontSize: 19, fontWeight: 700 as const, color: '#8a2f2f', margin: '0 0 10px', textTransform: 'uppercase' as const, letterSpacing: 1 }
const depositText = { fontSize: 16, lineHeight: '25px', margin: '0 0 10px', color: '#2a2018' }
const depositWarn = { fontSize: 15, lineHeight: '23px', margin: '6px 0 0', color: '#8a2f2f', fontWeight: 700 as const }
const duoTitle = { fontSize: 16, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }


