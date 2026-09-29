import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage } from "@/components/LegalPage";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

export const Route = createFileRoute("/privacy")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Privacy — Scammy Collectors" },
      {
        name: "description",
        content:
          "What Scammy Collectors collects, why, who else is involved, and how to ask us to delete it.",
      },
      { property: "og:title", content: "Privacy — Scammy Collectors" },
    ],
  }),
  component: PrivacyPage,
});

/**
 * Escrita a partir do que o site faz de facto — se mudar o que se recolhe (tabelas novas,
 * scripts de terceiros, cookies), esta página muda no mesmo commit e a data sobe.
 *   - contact_messages      → formulário de /contact (src/lib/contactMessages.ts)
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
      updated="30 September 2026"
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

      <h3>When you open a card page</h3>
      <p>
        We record which card was opened, when, and — if your browser shares it — the website you
        came from, as its domain only (such as google.com), never the full address. That's it: no
        name, no account, no IP address and no identifier in these records, so they can't be tied
        back to you. We use them to see which cards people are interested in.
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
      </ul>

      <h2>Who else is involved</h2>
      <ul>
        <li>
          <strong>Supabase</strong> — our database and image storage. Contact messages, the view and
          click records, and the card photos live there.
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
        object to how it's used, or get a copy of it. In practice that means the contact messages
        you sent — email <a href={`mailto:${email}`}>{email}</a> from the same address and we'll
        sort it.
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
