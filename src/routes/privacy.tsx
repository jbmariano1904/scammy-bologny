import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage } from "@/components/LegalPage";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

export const Route = createFileRoute("/privacy")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Privacy | Scammy Collectors" },
      {
        name: "description",
        content:
          "What Scammy Collectors collects, why, who else is involved, and how to ask us to delete it.",
      },
      { property: "og:title", content: "Privacy | Scammy Collectors" },
    ],
  }),
  component: PrivacyPage,
});

/**
 * Escrita a partir do que o site faz de facto — se mudar o que se recolhe (tabelas novas,
 * scripts de terceiros, cookies), esta página muda no mesmo commit e a data sobe.
 *   - contact_messages      → formulário de /contact (src/lib/contactMessages.ts)
 *   - requests              → propostas, lotes, /find-sell (src/lib/requests.ts) — 12 meses
 *   - sell-photos (bucket)  → fotos do "Sell to us" (src/lib/sellPhotos.ts) — 3 meses
 *   - card_alerts           → "Get alerts for" (src/lib/alerts.ts) — consentimento
 *   - auth.users / profiles → contas e cartão de colecionador (src/lib/account.ts)
 *   - purchases             → compras, passes e /cert (src/lib/purchases.ts)
 *   - packing-videos (bucket) → "Packed on camera" (src/lib/packingVideos.ts) — 12 meses
 *   - public_vault()        → /v/<handle>, só se o dono o tornar público
 *   - localStorage          → "Your club", lote, hora do último envio de formulário
 *   - card_views/card_clicks → src/lib/tracking.ts (sem IP nem identificador de pessoa)
 *   - sessionStorage         → intro do vault (VaultExperience.tsx)
 *   - localStorage           → sessão de quem entra na conta (supabase-js)
 *   - __cf_bm                → cookie da Cloudflare, posto pelo alojamento e pela base de dados
 *   - tipos de letra         → alojados em public/fonts (sem pedidos à Google)
 */
function PrivacyPage() {
  const { data: settings } = useSuspenseQuery(siteSettingsQueryOptions());
  const legal = settings.legal;
  const email = settings.contact.email;

  const missing = [
    !legal.legal_name && "legal name",
    !legal.nif && "NIF",
    !legal.address && "address",
    !legal.message_retention && "message retention period",
  ].filter((x): x is string => Boolean(x));

  return (
    <LegalPage
      eyebrow="Privacy"
      title="Your data, plainly"
      updated="18 November 2026"
      missing={missing}
    >
      <p>
        We collect very little, and this page lists all of it. Accounts are optional, there are no
        ads, no tracking across other sites, and we never sell your data.
      </p>

      <h2>Who we are</h2>
      <p>
        Scammy Collectors is an independent card seller based in Portugal, and the controller of the
        data described here.
      </p>
      {(legal.legal_name || legal.nif || legal.address) && (
        <ul>
          {legal.legal_name && (
            <li>
              <strong>Legal name:</strong> {legal.legal_name}
            </li>
          )}
          {legal.nif && (
            <li>
              <strong>NIF:</strong> {legal.nif}
            </li>
          )}
          {legal.address && (
            <li>
              <strong>Address:</strong> {legal.address}
            </li>
          )}
        </ul>
      )}
      <p>
        For anything on this page, email <a href={`mailto:${email}`}>{email}</a>.
      </p>

      <h2>What we collect</h2>

      <h3>When you use the contact form</h3>
      <p>
        Your name, email, the subject you pick and your message, plus the time it was sent. We use
        them only to reply to you. They are stored in our database, readable only by us, and never
        used for marketing or passed on to anyone.
        {legal.message_retention && (
          <>
            {" "}
            We go through stored messages regularly and delete the ones older than{" "}
            {legal.message_retention}. That clean-up is done by hand, not automatically.
          </>
        )}
      </p>
      <p>
        The legal basis is taking the steps you ask for (answering your question, handling an order)
        and our legitimate interest in replying to people who write to us.
      </p>

      <h3>When you make an offer, ask for a bundle, or ask us to find a card</h3>
      <p>
        Your name, your email and what you asked for: the amount you offered and for which card, the
        cards in your bundle and any note, or the card you&apos;re chasing and your budget. Plus the
        time it was sent. We use them only to answer you, by email, from our own inbox. They&apos;re
        stored in our database, readable only by us, and never used for marketing or passed on. We
        delete requests within 12 months of receiving them.
      </p>
      <p>The legal basis is taking the steps you ask for.</p>

      <h3>When you offer to sell us cards</h3>
      <p>
        Your name, your email, the list of cards and up to six photos. The photos are shrunk in your
        browser before they&apos;re sent and kept in private storage that only we can open. We use
        them only to value your cards and answer you. We delete the photos within 3 months of your
        request, and you can ask us to delete them sooner at any time. The rest of the request
        follows the 12 months above.
      </p>
      <p>The legal basis is taking the steps you ask for.</p>

      <h3>When you ask for alerts</h3>
      <p>
        Your email and what you chose to follow (a player, a club, or a type of card such as
        autographs, numbered or graded). We keep it only to tell you when a card like that arrives,
        and only because you ticked the box agreeing to it.
      </p>
      <p>
        Each sign-up comes with its own link to stop the alerts: it&apos;s shown on screen right
        after you sign up, and it&apos;s in every alert email we send you. Using it deletes the
        sign-up straight away, and you can also simply ask us. For now we tell people by hand, from
        our own email. If we ever start sending alerts automatically, the service that sends them
        will be named on this page first.
      </p>
      <p>The legal basis is your consent, which you can withdraw at any time.</p>

      <h3>If you create an account</h3>
      <p>
        Your email and a password. The password is handled by our database provider&apos;s sign-in
        service and stored scrambled (hashed), so we never see it. The emails that confirm your
        address or reset your password are sent through Lovable Cloud&apos;s built-in email service.
        We use your email only to sign you in and to link the cards you buy from us to your account.
      </p>
      <p>
        When you make your collector card, we also keep the handle you choose, your club, what you
        collect, what you&apos;re looking for (if you fill it in), the collector number we give you,
        and whether your vault is public. &quot;Save image&quot; draws the card on your own device.
        Nothing is sent to us to make it.
      </p>
      <p>The legal basis is providing the account you asked for.</p>

      <h3>When you buy a card from us</h3>
      <p>
        If you give us your email when you buy, we record it with the card, the date, the price you
        paid (if we note it) and the card&apos;s certificate code. Once you&apos;ve created an
        account with that same email and confirmed it, the card shows up in your account as a pass.
        Only you and we can see these records.
      </p>
      <p>
        Each certificate has a public page, the one the QR code on your pass opens. It shows the
        card, its photos and the date it sold, and nothing about you: no name, no email, no price.
        The QR code is drawn in your browser.
      </p>
      <p>
        The legal basis is taking the steps you ask for and our legitimate interest in keeping a
        record of what we sold.
      </p>

      <h3>&quot;Packed on camera&quot;</h3>
      <p>
        We may film your order being packed, so you can see your card left us in the condition we
        listed it. The video is kept in private storage. Only you can watch it, from your account,
        through a link that works for ten minutes, and we can watch it too. It never appears on your
        public vault or on the certificate page. We delete packing videos 12 months after the sale.
        That clean-up is done by hand, not automatically.
      </p>
      <p>The legal basis is our legitimate interest in showing each card was packed with care.</p>

      <h3>Your public vault</h3>
      <p>
        Your vault is private unless you switch it on. If you do, anyone with the link can see your
        handle, club, what you collect and what you&apos;re looking for, your collector number and
        level, and the cards you bought from us. Never your email or what you paid. Switch it off
        and the page disappears straight away.
      </p>

      <h3>Deleting your account</h3>
      <p>
        You can delete your account yourself, from your account page. That removes your sign-in and
        your collector card straight away. The record of each sale stays (your email, the card, the
        date and the price), no longer linked to any account. We keep it for as long as we need it
        as our record of what we sold and to keep the card&apos;s certificate valid, or for as long
        as the law requires us to, if that&apos;s longer. If you sign up again later with the same
        email and confirm it, those cards come back to your account. To have the sale records
        deleted too, email us.
      </p>

      <h3>When you open a card page</h3>
      <p>
        We record which card was opened, when, and — if your browser shares it — the website you
        came from, as its domain only (such as google.com), never the full address. That's it: no
        name, no account, no IP address and no identifier in these records, so they can't be tied
        back to you. We use them to see which cards people are interested in. The site may show how
        many times a card was viewed in the last day or week, as a plain count — nothing about who
        viewed it.
      </p>

      <h3>When you click through to Vinted</h3>
      <p>
        We record which card's Vinted button was clicked and when — again with nothing that
        identifies you. It tells us which listings get attention.
      </p>
      <p>Both of these rely on our legitimate interest in knowing how the catalogue is used.</p>

      <h3>What our providers see</h3>
      <p>
        Like any website, the servers that deliver these pages receive your IP address and basic
        browser information in order to send you the page. That is handled by the providers listed
        below under their own policies; we don't store it alongside anything above.
      </p>

      <h2>Cookies and your browser</h2>
      <p>
        We don't use analytics or advertising cookies, so there's no cookie banner. What does end up
        in your browser:
      </p>
      <ul>
        <li>
          <code>__cf_bm</code> — a cookie set by Cloudflare, which sits in front of our hosting and
          our database, to tell people apart from bots. It expires after 30 minutes and is needed
          for the site to work.
        </li>
        <li>
          A note in your browser's session storage that you've already seen the Vault intro, so it
          doesn't replay. It is never sent anywhere and disappears when you close the tab.
        </li>
        <li>
          If you sign in, your login session is kept in your browser&apos;s local storage so you
          stay signed in. Signing out removes it.
        </li>
        <li>
          If you pick &quot;Your club&quot;, your browser remembers it (local storage) so its cards
          show first. It never leaves your device; pick &quot;None&quot; to forget it.
        </li>
        <li>
          If you build a bundle, the list of cards is kept in your browser (local storage) until you
          send it or remove them. It&apos;s only sent to us when you ask for the bundle.
        </li>
        <li>
          When you send any of our forms, your browser notes the time (local storage) so the same
          form can&apos;t be fired twice in a row. It never leaves your device.
        </li>
      </ul>

      <h2>Who else is involved</h2>
      <ul>
        <li>
          <strong>Supabase</strong> — our database and file storage. Contact messages, offers,
          bundle and find/sell requests, alert sign-ups, accounts and sign-in, collector cards,
          purchase records and packing videos, the photos you send with &quot;Sell to us&quot;, the
          view and click records, and the card photos live there.
        </li>
        <li>
          <strong>Lovable Cloud</strong> — hosts and serves the website.
        </li>
        <li>
          <strong>Cloudflare</strong> — the network and security layer in front of both, which sets
          the cookie above.
        </li>
        <li>
          <strong>Vinted</strong> — purchases happen there, not here. The same goes for every link
          that takes you off this site: Vinted, our Instagram, and the shops and channels we
          recommend on the About page. Once you follow one, that site's own privacy policy applies.
          They're plain links — we don't send them any of your data, not even which page you came
          from.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>
        You can ask to see the data we hold about you, correct it, have it deleted, restrict or
        object to how it's used, or get a copy of it. In practice that means the contact messages,
        requests and alert sign-ups you sent, and your account, collector card, purchase records and
        packing videos — email <a href={`mailto:${email}`}>{email}</a> from the same address and
        we'll sort it.
      </p>
      <p>
        If you think we've got it wrong, you can also complain to the Portuguese data protection
        authority, the{" "}
        <a href="https://www.cnpd.pt" target="_blank" rel="noopener noreferrer">
          CNPD
        </a>
        .
      </p>

      <h2>Changes</h2>
      <p>If what we collect changes, this page changes with it and the date at the top moves.</p>
    </LegalPage>
  );
}
