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
import type { MissingInfo } from '../countdown-share'
import type { TemplateEntry } from './registry'
import { hello, t, type EmailLang } from './lang'
import { AppointmentLink } from './appointment-link'
import { PayButton } from './pay-button'
import { boldHeadline, depositHello, depositText } from '../personal-message-text'

interface Props {
  lang?: EmailLang
  appointmentUrl?: string
  missingInfo?: MissingInfo
  guestName?: string
  message?: string
  depositAmount?: string
  totalAmount?: string
  restAmount?: string
  priceItems?: Array<{ label: string; amount: string }>
  duration?: string
  studio?: string
  studioAddress?: string
  payUrl?: string
  payAmount?: string
  depositPartnerName?: string
  depositPartnerEmail?: string
  depositPartnerAmount?: string
  depositPartnerPayment?: string
  includeDepositInfo?: boolean
}

const EMAIL_ADDRESS = 'Lady-vanillaice@gmx.net'
const WHATSAPP_NUMBER = '+4915170568230'
const WHATSAPP_LINK = 'https://wa.me/4915170568230'

/** *Text* wird fett. */
const withBold = (text: string) =>
  text.split(/\*([^*\n]+)\*/).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))

const Email = ({ lang, guestName, message, depositAmount, depositPartnerName, depositPartnerEmail, depositPartnerAmount, depositPartnerPayment, includeDepositInfo = false, appointmentUrl, missingInfo, payUrl, payAmount }: Props) => {
  const deposit = depositText(lang, depositAmount, Boolean(depositPartnerName || depositPartnerAmount || depositPartnerPayment || depositPartnerEmail), { url: payUrl, amount: payAmount })
  return (
  <Html lang={lang ?? 'de'} dir="ltr">
    <Head />
    <Preview>{t(lang, 'Eine persönliche Nachricht von Lady Vanilla Ice.', 'A personal message from Lady Vanilla Ice.')}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Lady Vanilla Ice</Heading>
        <Text style={lead}>{includeDepositInfo ? depositHello(lang, guestName) : hello(lang, guestName)}</Text>

        {message ? (
          <>
            <Heading as="h2" style={h2}>{t(lang, 'Meine Nachricht an dich', 'My message to you')}</Heading>
            {boldHeadline(message).split(/\n{2,}/).map((para, i) => (
              <Text key={i} style={{ ...p, whiteSpace: 'pre-wrap' }}>{withBold(para)}</Text>
            ))}
          </>
        ) : null}

        {includeDepositInfo ? (
          <>
        <Hr style={hr} />

        <Section style={depositCard}>
          <Text style={depositTitle}>{withBold(deposit.title)}</Text>
          <Text style={depositTextStyle}>{withBold(deposit.ask)}{payUrl ? null : <> <strong>{deposit.target}</strong></>}</Text>
          <PayButton url={payUrl} amount={payAmount} lang={lang} />
          <Text style={depositTextStyle}>{deposit.after}</Text>
          <Text style={{ ...depositTextStyle, margin: 0 }}>{deposit.transfer}</Text>
        </Section>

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

        <AppointmentLink url={appointmentUrl} lang={lang} pending={includeDepositInfo} missing={missingInfo} />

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

        <Text style={signature}>— Lady Vanilla Ice{includeDepositInfo ? ' 👑' : ''}</Text>
      </Container>
    </Body>
  </Html>
  )
}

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
const label = { color: '#7a5c33', fontWeight: 600 as const }
const hr = { borderColor: '#ead9bf', margin: '28px 0' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }
const barCard = { backgroundColor: '#fff6e0', border: '2px solid #b8945f', padding: '18px 20px', borderRadius: 2, margin: '16px 0' }
const barTitle = { fontSize: 16, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }
const barText = { fontSize: 15, lineHeight: '24px', margin: '0 0 6px', color: '#2a2018' }
const barTextSmall = { fontSize: 12, lineHeight: '18px', margin: 0, color: '#7a5c33', fontStyle: 'italic' as const }
const depositCard = { backgroundColor: '#fdecec', border: '3px solid #8a2f2f', padding: '20px 22px', borderRadius: 4, margin: '0 0 20px' }
const depositTitle = { fontSize: 19, fontWeight: 700 as const, color: '#8a2f2f', margin: '0 0 10px', textTransform: 'uppercase' as const, letterSpacing: 1 }
const depositTextStyle = { fontSize: 16, lineHeight: '25px', margin: '0 0 10px', color: '#2a2018' }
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
