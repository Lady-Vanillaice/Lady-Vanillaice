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
import { ChatBox } from './chat-box'
import type { TemplateEntry } from './registry'
import { hello, t, type EmailLang } from './lang'

interface Props {
  lang?: EmailLang
  guestName?: string
  wishDate?: string
  duration?: string
  message?: string
  /** Persönlicher Chat-Link */
  chatUrl?: string
  /** Custom Content: Zahlung im Voraus, Preis und Zahlungsweg stehen im Chat. */
  isCustom?: boolean
  totalAmount?: string
}

const Email = ({ lang, guestName, wishDate, duration, message, chatUrl, isCustom, totalAmount }: Props) => (
    <Html lang={lang ?? 'de'} dir="ltr">
      <Head />
      <Preview>{isCustom && chatUrl
        ? t(lang, 'Preis und Zahlung findest du in deinem Chat.', 'You will find price and payment in your chat.')
        : t(lang, 'Deine Terminanfrage ist bei mir eingegangen.', 'I have received your appointment request.')}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Heading style={h1}>Lady Vanilla Ice</Heading>
          <Text style={lead}>
            {hello(lang, guestName)}
          </Text>
          {isCustom && chatUrl ? (
            <>
              <Text style={p}>{t(lang, 'Danke für Deine Custom-Anfrage. Sie ist bei mir eingegangen.', 'Thank you for your custom request. I have received it.')}</Text>
              <Text style={notice}>{totalAmount
                ? <>{t(lang, 'Dein Preis:', 'Your price:')} <strong>{totalAmount}</strong>. {t(lang, 'Bezahlt wird komplett im Voraus. Wie Du bezahlst, steht in Deinem Chat.', 'Payment is due in full in advance. Your chat tells you how to pay.')}</>
                : t(lang, 'Für den genauen Preis fehlt mir noch eine Angabe von Dir. Bitte schau kurz in Deinen Chat. Bezahlt wird komplett im Voraus.', 'I still need one detail from you for the exact price. Please have a quick look at your chat. Payment is due in full in advance.')}</Text>
            </>
          ) : (
            <>
          <Text style={p}>{t(lang, 'Danke für Deine Anfrage. Sie ist unverbindlich bei mir eingegangen. Ich prüfe Deine Angaben und melde mich persönlich bei Dir.', 'Thank you for your request. It has reached me and is non-binding. I will look at your details and get back to you personally.')}</Text>
          <Text style={notice}>{t(lang, 'Bitte leiste jetzt noch keine Zahlung. Zahlungsinformationen erhältst Du erst, wenn ich Deinen Termin persönlich reserviere oder final bestätige.', 'Please do not pay anything yet. You will only receive payment details once I have personally reserved or finally confirmed your appointment.')}</Text>
            </>
          )}
          <ChatBox url={chatUrl} lang={lang} />

          <Hr style={hr} />

          <Heading as="h2" style={h2}>{t(lang, 'Deine Angaben', 'Your details')}</Heading>
          <Section style={card}>
            {wishDate ? (
              <Text style={row}><strong style={label}>{t(lang, 'Wunschtermin', 'Requested date')}:</strong> {wishDate}</Text>
            ) : null}
            {duration ? (
              <Text style={row}><strong style={label}>{t(lang, 'Dauer', 'Duration')}:</strong> {duration}</Text>
            ) : null}
            {message ? (
              <>
                <Text style={{ ...row, marginBottom: 4 }}><strong style={label}>{t(lang, 'Deine Wünsche', 'Your wishes')}:</strong></Text>
                <Text style={{ ...row, whiteSpace: 'pre-wrap' }}>{message}</Text>
              </>
            ) : null}
          </Section>

          <Hr style={hr} />

          <Heading as="h2" style={h2}>{t(lang, 'Absagebedingungen', 'Cancellation terms')}</Heading>
          <Section style={card}>
            <Text style={row}>{t(lang, '♦️ Bis 48 Stunden vor Termin: Anzahlung bleibt erhalten und kann einmalig angerechnet werden.', '♦️ Up to 48 hours before the appointment: your deposit is kept and can be credited once.')}</Text>
            <Text style={row}>{t(lang, '♦️ Weniger als 48 Stunden vor Termin: Die Anzahlung verfällt.', '♦️ Less than 48 hours before the appointment: the deposit is forfeited.')}</Text>
            <Text style={row}>{t(lang, '♦️ Bei Absage am Tag des Termins, bei Nichterscheinen oder Verspätung ab 20 Minuten: Der gesamte vereinbarte Tribut ist zu zahlen. Deine Anzahlung wird darauf angerechnet.', '♦️ Cancellation on the day of the appointment, no-show or a delay of 20 minutes or more: the full agreed tribute is payable. Your deposit is credited towards it.')}</Text>
            <Text style={row}>{t(lang, '♦️ Eine Rückerstattung ist ausgeschlossen.', '♦️ Refunds are not possible.')}</Text>
          </Section>

          <Hr style={hr} />

          <Text style={p}>
            {chatUrl ? (
              <>
                {t(lang, 'Bitte antworte nicht auf diese E-Mail, sondern schreib mir', 'Please do not reply to this e-mail. Write to me')}{' '}
                <a href={chatUrl} style={link}>{t(lang, 'im Chat', 'in the chat')}</a>. {t(lang, 'Wenn es dringend ist, geht auch WhatsApp:', 'If it is urgent, you can also use WhatsApp:')}{' '}
              </>
            ) : (
              <>
                {t(lang, 'Bei dringenden Fragen erreichst Du mich jederzeit unter', 'For urgent questions you can always reach me at')}{' '}
                <a href="mailto:Lady-vanillaice@gmx.net" style={link}>
                  Lady-vanillaice@gmx.net
                </a>{' '}
                {t(lang, 'oder WhatsApp:', 'or on WhatsApp:')}{' '}
              </>
            )}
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
  subject: (data: Record<string, any>) => t(data?.lang, 'Deine unverbindliche Anfrage ist eingegangen — Lady Vanilla Ice', 'I have received your non-binding request — Lady Vanilla Ice'),
  displayName: 'Buchungsbestätigung (Gast)',
  previewData: {
    guestName: 'M.',
    wishDate: '2026-07-12 20:00',
    duration: '120 Minuten',
    message: 'Würde mich sehr über ein erstes Treffen freuen.',
    chatUrl: 'https://www.lady-vanillaice.com/termin/0123456789abcdef01234567#chat',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Georgia, "Times New Roman", serif', color: '#1a1410' }
const container = { padding: '32px 28px', maxWidth: 560, margin: '0 auto' }
const h1 = { fontSize: 28, letterSpacing: 2, color: '#b8945f', textAlign: 'center' as const, margin: '0 0 24px', fontWeight: 400 }
const h2 = { fontSize: 14, letterSpacing: 2, textTransform: 'uppercase' as const, color: '#b8945f', margin: '24px 0 12px' }
const lead = { fontSize: 17, lineHeight: '26px', margin: '0 0 14px' }
const p = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const notice = { ...p, backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '14px 16px', color: '#7a5c33' }
const card = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2 }
const row = { fontSize: 14, lineHeight: '22px', margin: '4px 0', color: '#2a2018' }
const label = { color: '#7a5c33', fontWeight: 600 as const }
const hr = { borderColor: '#ead9bf', margin: '28px 0' }
const link = { color: '#b8945f' }
const signature = { fontSize: 14, fontStyle: 'italic' as const, marginTop: 24, color: '#7a5c33' }

