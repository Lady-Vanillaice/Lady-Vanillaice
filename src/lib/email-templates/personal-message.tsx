import React from 'react'
import {
  Body,
  Button,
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
import { hello, t, type EmailLang } from './lang'
import { AppointmentLink } from './appointment-link'

interface Props {
  lang?: EmailLang
  appointmentUrl?: string
  guestName?: string
  message?: string
  depositAmount?: string
  totalAmount?: string
  restAmount?: string
  priceItems?: Array<{ label: string; amount: string }>
  duration?: string
  studio?: string
  studioAddress?: string
  depositPartnerName?: string
  depositPartnerEmail?: string
  depositPartnerAmount?: string
  depositPartnerPayment?: string
  includeDepositInfo?: boolean
}

const EMAIL_ADDRESS = 'Lady-vanillaice@gmx.net'
const PAYPAL_ADDRESS = 'info@herzblutmadl.com'
const WHATSAPP_NUMBER = '+4915170568230'
const WHATSAPP_LINK = 'https://wa.me/4915170568230'

const Email = ({ lang, guestName, message, depositAmount, totalAmount, restAmount, duration, studio, studioAddress, depositPartnerName, depositPartnerEmail, depositPartnerAmount, depositPartnerPayment, includeDepositInfo = false, priceItems, appointmentUrl }: Props) => (
  <Html lang={lang ?? 'de'} dir="ltr">
    <Head />
    <Preview>{t(lang, 'Eine persönliche Nachricht von Lady Vanilla Ice.', 'A personal message from Lady Vanilla Ice.')}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={lead}>{hello(lang, guestName)}</Text>

        {message ? (
          <>
            <Heading as="h2" style={h2}>{t(lang, 'Meine Nachricht an dich', 'My message to you')}</Heading>
            {message.split(/\n{2,}/).map((para, i) => (
              <Text key={i} style={{ ...p, whiteSpace: 'pre-wrap' }}>{para}</Text>
            ))}
          </>
        ) : null}

        {includeDepositInfo ? (
          <>
        <Hr style={hr} />

        <Section style={depositCard}>
          <Text style={depositTitle}>{t(lang, '💳 Anzahlung – Termin fixieren', '💳 Deposit – secure your appointment')}</Text>
          <Text style={depositText}>
            {t(lang, 'Wenn du mit dem einverstanden bist, was ich dir geschrieben habe, leiste bitte eine Anzahlung von', 'If you agree with what I have written to you, please pay a deposit of')}{' '}
            <strong>{depositAmount || t(lang, 'dem vereinbarten Betrag', 'the agreed amount')}</strong>{' '}
            {t(lang, '– erst dann ist dein Termin verbindlich für dich reserviert.', '– only then is your appointment reserved for you.')}
          </Text>
          <Text style={{ ...depositText, margin: 0 }}>
            {t(lang, 'Meine PayPal-Adresse für meinen Anteil lautet:', 'My PayPal address for my share is:')} <strong>{PAYPAL_ADDRESS}</strong>.
          </Text>
        </Section>

        {depositAmount || totalAmount || duration || restAmount ? (
          <Section style={card}>
            {duration ? (
              <Text style={row}><strong style={label}>{t(lang, 'Dauer', 'Duration')}:</strong> {duration}</Text>
            ) : null}
            {studio ? (
              <Text style={row}><strong style={label}>Studio:</strong> {studio}</Text>
            ) : null}
            {studioAddress ? (
              <Text style={row}><strong style={label}>{t(lang, 'Adresse', 'Address')}:</strong> {studioAddress}</Text>
            ) : null}
            {totalAmount ? (
              priceItems && priceItems.length > 0 ? (
                <>
                  {priceItems.map((item, i) => (
                    <PriceRow key={i} name={item.label} amount={item.amount} />
                  ))}
                  <PriceRow name={t(lang, 'Gesamtbetrag', 'Total')} amount={totalAmount} strong divider />
                </>
              ) : (
                <PriceRow name={t(lang, 'Gesamtpreis', 'Total price')} amount={totalAmount} strong />
              )
            ) : null}
            {depositAmount ? (
              <PriceRow name={t(lang, 'Anzahlung', 'Deposit')} amount={depositAmount} />
            ) : null}
            {restAmount ? (
              <>
                <PriceRow name={t(lang, 'Restbetrag (bar vor Ort)', 'Remaining amount (cash on site)')} amount={restAmount} />
                <Text style={cashNote}>{t(lang, '💶 Bitte bring den Restbetrag in bar zum Termin mit – Kartenzahlung ist vor Ort nicht möglich.', '💶 Please bring the remaining amount in cash – card payment is not possible on site.')}</Text>
              </>
            ) : null}
          </Section>
        ) : (
          <Text style={{ ...p, fontStyle: 'italic' }}>{t(lang, 'Die genaue Höhe der Anzahlung richtet sich nach der gewünschten Dauer der Session. Sobald wir uns über die Stundenzahl einig sind, teile ich dir den exakten Betrag mit.', 'The exact deposit depends on how long you would like the session to be. As soon as we have agreed on the number of hours, I will tell you the exact amount.')}</Text>
        )}





        {depositPartnerName || depositPartnerAmount || depositPartnerPayment || depositPartnerEmail ? (
          <Section style={duoCard}>
            <Text style={duoTitle}>{t(lang, '💎 Duo-Termin — Anzahlung geteilt', '💎 Duo appointment — split deposit')}</Text>
            <Text style={barText}>
              {t(lang, 'Ein Teil der Anzahlung geht an', 'Part of the deposit goes to')} {depositPartnerName || t(lang, 'meine Kollegin', 'my colleague')}.
            </Text>
            {depositPartnerAmount ? (
              <Text style={barText}><strong>{t(lang, 'Anteil', 'Share')}:</strong> {depositPartnerAmount}</Text>
            ) : null}
            {depositPartnerPayment || depositPartnerEmail ? (
              <Text style={barText}>
                <strong>{t(lang, 'Zahlung', 'Payment')}:</strong> {depositPartnerPayment || depositPartnerEmail}
              </Text>
            ) : null}
          </Section>
        ) : null}
          </>
        ) : null}

        <AppointmentLink url={appointmentUrl} lang={lang} />

        <Hr style={hr} />

        <Heading as="h2" style={h2}>{t(lang, 'Fragen oder Rücksprache', 'Questions')}</Heading>
        <Text style={p}>{t(lang, 'Wenn du noch Fragen hast oder vorab etwas mit mir besprechen möchtest, melde dich gerne direkt bei mir – per E-Mail oder WhatsApp:', 'If you still have questions or would like to discuss something with me beforehand, feel free to contact me directly – by e-mail or WhatsApp:')}</Text>

        <Section style={{ textAlign: 'center' as const, margin: '18px 0 8px' }}>
          <Button href={`mailto:${EMAIL_ADDRESS}`} style={btn}>
            ✉ {EMAIL_ADDRESS}
          </Button>
        </Section>
        <Section style={{ textAlign: 'center' as const, margin: '0 0 18px' }}>
          <Button href={WHATSAPP_LINK} style={btnOutline}>
            WhatsApp: {WHATSAPP_NUMBER}
          </Button>
        </Section>

        <Text style={signature}>— Lady Vanilla Ice</Text>
        {includeDepositInfo ? (
          <Text style={altPayNote}>{t(lang, 'Falls PayPal bei dir nicht klappt, geht zur Not auch eine Sofortüberweisung – schreib mir dafür einfach kurz eine Mail oder WhatsApp.', 'If PayPal does not work for you, an instant bank transfer is also possible – just send me a short e-mail or WhatsApp message.')}</Text>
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
  subject: (data: Record<string, any>) => t(data?.lang, 'Persönliche Nachricht von Lady Vanilla Ice', 'Personal message from Lady Vanilla Ice'),
  displayName: 'Persönliche Nachricht (Gast)',
  previewData: {
    guestName: 'M.',
    message: 'Danke für deine Anfrage – ich habe mir kurz Zeit genommen, dir persönlich zu antworten.',
    duration: '120 Minuten',
    totalAmount: '600 €',
    depositAmount: '300 €',
    restAmount: '300 €',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const h2 = { fontSize: 14, letterSpacing: 2, textTransform: 'uppercase' as const, color: '#b8945f', margin: '24px 0 12px' }
const lead = { fontSize: 17, lineHeight: '26px', margin: '0 0 14px' }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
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
const depositCard = { backgroundColor: '#fdecec', border: '3px solid #8a2f2f', padding: '20px 22px', borderRadius: 4, margin: '0 0 20px' }
const depositTitle = { fontSize: 19, fontWeight: 700 as const, color: '#8a2f2f', margin: '0 0 10px', textTransform: 'uppercase' as const, letterSpacing: 1 }
const depositText = { fontSize: 16, lineHeight: '25px', margin: '0 0 10px', color: '#2a2018' }
const duoCard = { backgroundColor: '#f5ecd8', border: '2px dashed #b8945f', padding: '18px 20px', borderRadius: 2, margin: '16px 0' }
const duoTitle = { fontSize: 16, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }

const btn = {
  backgroundColor: '#b8945f',
  color: '#ffffff',
  padding: '12px 22px',
  fontSize: 14,
  letterSpacing: 1,
  textDecoration: 'none',
  borderRadius: 2,
  display: 'inline-block',
}
const btnOutline = {
  backgroundColor: '#ffffff',
  color: '#7a5c33',
  padding: '12px 22px',
  fontSize: 14,
  letterSpacing: 1,
  textDecoration: 'none',
  border: '1px solid #b8945f',
  borderRadius: 2,
  display: 'inline-block',
}
