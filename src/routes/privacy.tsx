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
 *   - localStorage          → "Your club", lote, hora do último envio de formulário
 *   - card_views/card_clicks → src/lib/tracking.ts (sem IP nem identificador de pessoa)
 *   - sessionStorage         → intro do vault (VaultExperience.tsx)
 *   - localStorage           → sessão do admin (supabase-js)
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
        We collect very little, and this page lists all of it. No accounts for buyers, no ads, no
        tracking across other sites, and we never sell your data.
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
          The site has a single admin account, the owner's, and sign-up for new users is turned off.
          When the owner signs in, that login session is kept in the browser's local storage.
          Visitors can't create an account, so this never applies to you.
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
          bundle and find/sell requests, alert sign-ups, the photos you send with &quot;Sell to
          us&quot;, the view and click records, and the card photos live there.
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
        requests and alert sign-ups you sent — email <a href={`mailto:${email}`}>{email}</a> from
        the same address and we'll sort it.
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
