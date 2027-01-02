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
import type { MissingInfo } from '../countdown-share'
import type { TemplateEntry } from './registry'
import { hello, t, type EmailLang } from './lang'
import { AppointmentLink } from './appointment-link'
import { ArrivalInfo } from './arrival-info'
import { PayButton } from './pay-button'
import { PAYPAL_ADDRESS } from '../payment-link'


interface Props {
  lang?: EmailLang
  appointmentUrl?: string
  missingInfo?: MissingInfo
  guestName?: string
  wishDate?: string
  duration?: string
  studio?: string
  studioAddress?: string
  arrival?: { de: string[]; en: string[] }
  totalAmount?: string
  depositAmount?: string
  restAmount?: string
  priceItems?: Array<{ label: string; amount: string }>
  confirmationNote?: string
  depositPending?: boolean
  depositPaid?: boolean
  payUrl?: string
  payAmount?: string
  depositPartnerName?: string
  depositPartnerEmail?: string
  depositPartnerAmount?: string
  depositPartnerPayment?: string
}

const Email = ({ lang, guestName, wishDate, duration, studio, studioAddress, totalAmount, depositAmount, restAmount, confirmationNote, depositPending, depositPaid, depositPartnerName, depositPartnerEmail, depositPartnerAmount, depositPartnerPayment, priceItems, appointmentUrl, missingInfo, arrival, payUrl, payAmount }: Props) => (
  <Html lang={lang ?? 'de'} dir="ltr">
    <Head />
    <Preview>
      {depositPending && !depositPaid
        ? t(lang, 'Dein Termin ist reserviert – bitte Anzahlung überweisen.', 'Your appointment is reserved – please send your deposit.')
        : t(lang, 'Dein Termin ist bestätigt.', 'Your appointment is confirmed.')}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={lead}>
          {hello(lang, guestName)}
        </Text>

        {confirmationNote ? (
          <>
            <Heading as="h2" style={h2}>{t(lang, 'Persönliche Nachricht', 'Personal message')}</Heading>
            <Section style={card}>
              <Text style={{ ...p, whiteSpace: 'pre-wrap', margin: 0 }}>{confirmationNote}</Text>
            </Section>
          </>
        ) : null}

        {depositPending && !depositPaid ? (
          <Section style={depositCard}>
            <Text style={depositTitle}>{t(lang, '💳 Anzahlung nötig', '💳 Deposit required')}</Text>
            <Text style={depositText}>
              {t(lang, 'Dein Termin ist erst fest gebucht, wenn deine Anzahlung', 'Your appointment is only booked once your deposit')}
              {depositAmount ? <> {t(lang, 'von', 'of')} <strong>{depositAmount}</strong></> : null} {t(lang, 'bei mir eingegangen ist.', 'has reached me.')}
            </Text>
            {payUrl ? (
              <Text style={depositText}>
                {payAmount
                  ? t(lang, 'Tippe einfach auf den Knopf. Betrag und Empfänger sind bei PayPal schon eingetragen.', 'Just tap the button. The amount and recipient are already filled in at PayPal.')
                  : t(lang, 'Tippe einfach auf den Knopf und trage meinen Anteil ein. Der Empfänger steht bei PayPal schon da.', 'Just tap the button and enter my share. The recipient is already filled in at PayPal.')}
              </Text>
            ) : (
              <Text style={depositText}>
                {t(lang, 'Bitte überweise meinen Anteil zeitnah via PayPal an', 'Please send my share soon via PayPal to')} <strong>{PAYPAL_ADDRESS}</strong>.
              </Text>
            )}
            <PayButton url={payUrl} amount={payAmount} lang={lang} />
            <Text style={depositWarn}>{t(lang, '⏳ Ohne Anzahlung wird der Zeitslot nach 24 Stunden automatisch wieder freigegeben.', '⏳ Without a deposit, the time slot is automatically released again after 24 hours.')}</Text>
          </Section>
        ) : null}

        {depositPending && !depositPaid && (depositPartnerName || depositPartnerAmount || depositPartnerPayment || depositPartnerEmail) ? (
          <Section style={duoCard}>
            <Text style={duoTitle}>{t(lang, '💎 Duo-Termin — Anzahlung geteilt', '💎 Duo appointment — split deposit')}</Text>
            <Text style={p}>
              {t(lang, 'Ein Teil der Anzahlung geht an', 'Part of the deposit goes to')} {depositPartnerName || t(lang, 'meine Kollegin', 'my colleague')}.
            </Text>
            {depositPartnerAmount ? (
              <Text style={p}><strong>{t(lang, 'Anteil', 'Share')}:</strong> {depositPartnerAmount}</Text>
            ) : null}
            {depositPartnerPayment || depositPartnerEmail ? (
              <Text style={p}>
                <strong>{t(lang, 'Zahlung', 'Payment')}:</strong> {depositPartnerPayment || depositPartnerEmail}
              </Text>
            ) : null}
          </Section>
        ) : null}

        <Heading as="h2" style={h2}>{t(lang, 'Deine Termindetails', 'Your appointment details')}</Heading>
        <Section style={card}>
          {wishDate ? (
            <Text style={row}><strong style={label}>{t(lang, 'Datum & Uhrzeit', 'Date & time')}:</strong> {wishDate}</Text>
          ) : null}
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
            <PriceRow name={t(lang, 'Restbetrag (bar vor Ort)', 'Remaining amount (cash on site)')} amount={restAmount} />
          ) : null}
          {restAmount || depositPaid ? (
            <Text style={cashNote}>{t(lang, '💶 Bitte bring den Restbetrag in bar zum Termin mit – Kartenzahlung ist vor Ort nicht möglich.', '💶 Please bring the remaining amount in cash – card payment is not possible on site.')}</Text>
          ) : null}
        </Section>

        <ArrivalInfo arrival={arrival} lang={lang} />
        <AppointmentLink url={appointmentUrl} lang={lang} pending={depositPending && !depositPaid} missing={missingInfo} />

        <Hr style={hr} />

        <Section style={card}>
          {depositPending && !depositPaid ? (
            <Text style={{ ...highlight, margin: 0 }}>{t(lang, '✔ Dein Termin ist für dich reserviert.', '✔ Your appointment is reserved for you.')}</Text>
          ) : (
            <>
              <Text style={highlight}>{t(lang, '✔ Dein Termin ist bestätigt.', '✔ Your appointment is confirmed.')}</Text>
              <Text style={{ ...p, margin: 0 }}>
                {depositPaid
                  ? t(lang, 'Deine Anzahlung ist bei mir eingegangen – dein Platz gehört dir. Vielen Dank!', 'I have received your deposit – your place is yours. Thank you!')
                  : t(lang, 'Dein Platz bei mir gehört dir.', 'Your place with me is yours.')}
              </Text>
            </>
          )}
          {depositPaid ? (
            <Text style={{ ...highlight, margin: '12px 0 0' }}>{t(lang, '⚠️ Bitte bestätige mir deinen Termin am Vortag einmal kurz.', '⚠️ Please briefly confirm your appointment with me the day before.')}</Text>
          ) : null}
        </Section>

        <Hr style={hr} />

        <Text style={p}>{t(lang, 'Wenn du möchtest, kannst du mir vor unserer Session noch deine Vorlieben und Tabus dalassen.', 'If you like, you can tell me your preferences and taboos before our session.')}</Text>
        <Text style={p}>{t(lang, 'Sei pünktlich – aber nicht zu früh.', 'Be on time – but not too early.')}</Text>
        <Text style={p}>{t(lang, 'Ich freue mich auf dich – und auf das, was zwischen uns entsteht.', 'I am looking forward to you – and to what will unfold between us.')}</Text>

        <Text style={signature}>— Lady Vanilla Ice</Text>
        {depositPending && !depositPaid ? (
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
  subject: (data: Record<string, any>) => t(data?.lang, 'Dein Termin ist bestätigt — Lady Vanilla Ice', 'Your appointment is confirmed — Lady Vanilla Ice'),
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


