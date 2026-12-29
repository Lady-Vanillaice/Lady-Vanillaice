import React from 'react'
import { Button, Section } from '@react-email/components'
import { t, type EmailLang } from './lang'

/** Knopf zum Zahlungslink. Ohne Link erscheint nichts. */
export const PayButton = ({ url, amount, lang }: { url?: string; amount?: string; lang?: EmailLang }) =>
  url ? (
    <Section style={{ textAlign: 'center' as const, margin: '6px 0 16px' }}>
      <Button href={url} style={btn}>
        {amount ? t(lang, `${amount} mit PayPal zahlen`, `Pay ${amount} with PayPal`) : t(lang, 'Mit PayPal zahlen', 'Pay with PayPal')}
      </Button>
    </Section>
  ) : null

const btn = {
  backgroundColor: '#8a2f2f',
  color: '#ffffff',
  padding: '14px 24px',
  fontSize: 17,
  fontWeight: 700 as const,
  textDecoration: 'none',
  borderRadius: 4,
  display: 'inline-block',
}
