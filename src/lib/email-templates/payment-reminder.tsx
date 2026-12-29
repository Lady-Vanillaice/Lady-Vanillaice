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
import { hello, t, type EmailLang } from './lang'
import { PayButton } from './pay-button'
import { PAYPAL_ADDRESS } from '../payment-link'

interface Props {
  lang?: EmailLang
  guestName?: string
  wishDate?: string
  duration?: string
  depositAmount?: string
  payUrl?: string
}

const Email = ({ lang, guestName, wishDate, duration, depositAmount, payUrl }: Props) => (
  <Html lang={lang ?? 'de'} dir="ltr">
    <Head />
    <Preview>{t(lang, 'Erinnerung: Deine Anzahlung steht noch aus.', 'Reminder: your deposit is still open.')}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={lead}>
          {hello(lang, guestName)}
        </Text>
        <Text style={p}>
          {t(lang, 'Deine Anzahlung ist bei mir noch nicht eingegangen. Ohne Anzahlung kann ich Deinen Termin leider', 'I have not received your deposit yet. Without a deposit I unfortunately')}{' '}
          <strong>{t(lang, 'nicht fixieren', 'cannot secure')}</strong>{' '}
          {t(lang, 'und muss ihn andernfalls wieder freigeben.', 'your appointment and will have to release it again.')}
        </Text>

        {(wishDate || duration) && (
          <>
            <Hr style={hr} />
            <Heading as="h2" style={h2}>{t(lang, 'Dein Termin', 'Your appointment')}</Heading>
            <Section style={card}>
              {wishDate ? (
                <Text style={row}><strong style={label}>{t(lang, 'Termin', 'Appointment')}:</strong> {wishDate}</Text>
              ) : null}
              {duration ? (
                <Text style={row}><strong style={label}>{t(lang, 'Dauer', 'Duration')}:</strong> {duration}</Text>
              ) : null}
            </Section>
          </>
        )}

        <Hr style={hr} />

        <Heading as="h2" style={h2}>{t(lang, 'Anzahlung', 'Deposit')}</Heading>
        <Text style={p}>
          {t(lang, 'Bitte überweise die Anzahlung', 'Please send the deposit')}{' '}
          {depositAmount ? <>{t(lang, 'in Höhe von', 'of')} <strong>{depositAmount}</strong>{' '}</> : null}
          {payUrl
            ? t(lang, 'zeitnah per PayPal. Tippe einfach auf den Knopf, der Empfänger ist schon eingetragen.', 'soon via PayPal. Just tap the button, the recipient is already filled in.')
            : <>{t(lang, 'zeitnah via PayPal an', 'soon via PayPal to')} <strong>{PAYPAL_ADDRESS}</strong>.</>}
        </Text>
        <PayButton url={payUrl} amount={depositAmount} lang={lang} />

        <Text style={p}>{t(lang, 'Sobald die Zahlung bei mir eingegangen ist, gehört der Termin Dir und Du erhältst die finale Bestätigung.', 'As soon as I have received the payment, the appointment is yours and you will get the final confirmation.')}</Text>

        <Hr style={hr} />

        <Text style={p}>
          {t(lang, 'Bei Fragen erreichst Du mich jederzeit unter', 'If you have questions, you can always reach me at')}{' '}
          <a href="mailto:Lady-vanillaice@gmx.net" style={link}>
            Lady-vanillaice@gmx.net
          </a>{' '}
          {t(lang, 'oder WhatsApp:', 'or on WhatsApp:')}{' '}
          <a href="https://wa.me/4915170568230" style={link}>
            +4915170568230
          </a>{' '}{t(lang, '(bitte schreiben, nicht anrufen).', '(please write, do not call).')}</Text>
        <Text style={signature}>— Lady Vanilla Ice</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Record<string, any>) => t(data?.lang, 'Erinnerung: Anzahlung noch offen — Lady Vanilla Ice', 'Reminder: deposit still open — Lady Vanilla Ice'),
  displayName: 'Zahlungserinnerung',
  previewData: {
    guestName: 'M.',
    wishDate: '2026-07-29 10:00',
    duration: '120 Minuten',
    depositAmount: '300 €',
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
const link = { color: '#b8945f' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }
