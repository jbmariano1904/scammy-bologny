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
 *   - appraisals            → "Appraise my card" (src/lib/appraisals.ts) — fotos 3 meses, resto 12
 *   - pull_entries / pull_votes → "Pull of the week" (src/lib/pull.ts) — fotos 3 meses, resto 12
 *   - community-photos (bucket) → fotos aprovadas, públicas (avaliações e pull of the week)
 *   - requests kind 'break' → reservas de breaks, só com shop.breaks_enabled
 *   - localStorage           → identificador de votação e voto da semana (src/lib/pull.ts)
 *   - collection_cards + collection-photos (privado) / collection-public → cartas da coleção
 *                              do cliente (src/lib/collection.ts); rejeitar apaga a carta e as
 *                              fotos; collection_rejections (nome + nota) guardado 12 meses
 *   - Google Wallet          → só ao carregar no botão (src/lib/googleWallet.functions.ts);
 *                              wallet_pass_requests: registo do limite, apagado ao fim de um dia
 *   Limpezas: à mão no admin (src/lib/communityRetention.ts).
 *   - localStorage          → lote (limpo ao sair da conta), hora do último envio de formulário;
 *                              o clube favorito vive no perfil (profiles.club), não no browser
 *   - card_views/card_clicks → src/lib/tracking.ts (sem IP nem identificador de pessoa)
 *   - "View in 3D"           → o modelo 3D na própria página, nada sobre a pessoa; no
 *                              "Try on your desk" (AR) a câmara só no visor AR do telemóvel
 *                              (WebXR / Scene Viewer / Quick Look); nada da câmara nos chega;
 *                              sem contagem de uso (DeskView.tsx)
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
      updated="26 November 2026"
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

      <h3>When you ask us to appraise a card</h3>
      <p>
        The card you describe, up to four photos, the name or handle you&apos;d like shown
        (optional) and your email. Your email is only for us, in case we have a question about the
        card. It&apos;s never shown. The photos go to private storage that only we can open.
      </p>
      <p>
        Your appraisal only goes public if you tick the box agreeing to it and we then choose to
        publish it. If we do, the page shows the main photo, the card as you described it, the name
        you gave (if you gave one) and our appraisal: the value range, the verdict and our note.
        Never your email or your other photos. It stays up until we take it down, and you can ask us
        to remove it at any time. When it comes down, its public photo is deleted straight away.
      </p>
      <p>
        We delete the photos 3 months after you send them. If your appraisal is published, the main
        photo stays for as long as it&apos;s up, and the others go at 3 months. We delete the rest
        of the request within 12 months of receiving it. If your appraisal is published, it stays
        up, but we still delete your email at 12 months. That clean-up is done by hand, not
        automatically.
      </p>
      <p>The legal basis is your consent, which you can withdraw at any time.</p>

      <h3>When you enter the Pull of the week</h3>
      <p>
        The photo of your pull, the card&apos;s name and the name or handle you&apos;d like shown.
        No email.
      </p>
      <p>
        Your entry only goes public if you tick the box agreeing to it and we then approve it.
        Approved entries appear on the vote page for that week, with the photo, the card, your name
        and the number of votes. If yours wins, it&apos;s shown on the homepage the following week.
        You can ask us to remove it at any time.
      </p>
      <p>
        We delete the photo 3 months after you send it if it&apos;s not approved. If it is approved,
        winners included, we delete it 3 months after the end of the week it was voted on. The rest
        of the entry (your name and the card) is deleted 12 months after the end of that week. That
        clean-up is done by hand, not automatically.
      </p>
      <p>The legal basis is your consent, which you can withdraw at any time.</p>

      <h3>When you vote</h3>
      <p>
        Your browser gets a random code (kept in its local storage) so it can vote once a week. We
        store that code with your vote: the week and the entry you picked. No name, no account, no
        IP address, nothing that identifies you. Only the totals are ever shown.
      </p>
      <p>The legal basis is our legitimate interest in running a fair vote.</p>

      {settings.shop.breaks_enabled && (
        <>
          <h3>When you reserve spots in a break</h3>
          <p>
            Your name, your email and the spots you picked, with their total. We use them only to
            confirm your spots by email. Reserving isn&apos;t a payment. Nothing about you is shown
            on the site: other visitors only see that a spot is on hold or taken, never by whom.
            Reservations are kept like the other requests and deleted within 12 months.
          </p>
          <p>The legal basis is taking the steps you ask for.</p>
        </>
      )}

      <h3>If you create an account</h3>
      <p>
        Your email and a password. The password is handled by our database provider&apos;s sign-in
        service and stored scrambled (hashed), so we never see it. The emails that confirm your
        address or reset your password are sent through Lovable Cloud&apos;s built-in email service.
        We use your email only to sign you in and to link the cards you buy from us to your account.
        If you sign in with Google, Google tells us your email address and confirms it&apos;s yours;
        we don&apos;t get your Google password or anything else from your Google account.
      </p>
      <p>
        When you make your collector card, we also keep the handle you choose, the name you&apos;d
        like on it (optional), your club, what you collect, what you&apos;re looking for (if you
        fill it in), the collector number we give you, and whether your vault is public. We may also
        give your card a level by hand, or put a logo on it; those are chosen by us, not taken from
        anything you send. &quot;Save image&quot; draws the card on your own device. Nothing is sent
        to us to make it.
      </p>
      <p>
        Every account also gets its own welcome code, for 10% off once at our card show table. When
        we approve it there, we record when it was used and which of us approved it. Our phone reads
        the QR code on the device itself: only the code is sent, never the camera picture. The code
        is deleted with your account.
      </p>
      <p>The legal basis is providing the account you asked for.</p>

      <h3>Card-show badges</h3>
      <p>
        When you visit our table at a card show, we can give you that show&apos;s badge by reading
        your collector QR. We keep which card shows you visited us at, when you got each badge and,
        if a badge unlocks an offer, whether and when you used it. Unless you choose to show them on
        your public card (see below), only you and we can see this.
      </p>
      <p>
        Your badges appear on your public card only if your vault is public and you switch on
        &quot;Show my badges on my public card&quot;. It stays off until you do. Deleting your
        account deletes all of this.
      </p>
      <p>
        The legal basis is providing the account you asked for and, for the public card, your choice
        to show them.
      </p>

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
        handle, your name (if you added one), club, what you collect and what you&apos;re looking
        for, your collector number and level, the logo on your card if it has one, and the cards you
        bought from us. Never your email or what you paid. Switch it off and the page disappears
        straight away.
      </p>

      <h3>Cards from your own collection</h3>
      <p>
        You can add cards you own but didn&apos;t buy from us to your vault: photos of the front
        and, if you like, the back, the card&apos;s name, and optionally its numbering and set. The
        photos are cropped and resized on your own device before they&apos;re sent, then kept in
        private storage that only you and we can open.
      </p>
      <p>
        They only go public if your vault is public and we approve the card. Then the vault shows
        the photos, the name, the numbering and the set — always marked &quot;From my
        collection&quot; and &quot;Not verified by Scammy Collectors&quot;. We haven&apos;t seen
        these cards, so they never get a certificate or a wallet pass. Making your vault public
        doesn&apos;t approve anything by itself. If we turn a card down, we may add a short note
        that only you see.
      </p>
      <p>
        You can edit or delete any of them whenever you like; deleting a card deletes its photos.
        When a card comes off your public vault (deleted, changed, or your vault goes private), its
        public copy is deleted straight away. If we don&apos;t accept a card from your collection
        for your public vault, we delete it and its photos straight away. We keep only the
        card&apos;s name and our note, so we can tell you why, for up to 12 months. Deleting your
        account deletes all these cards and their photos too.
      </p>
      <p>
        The legal basis is providing the vault you asked for and, for the public vault, your choice
        to make it public.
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

      <h3>If you add a pass to Google Wallet</h3>
      <p>
        Your account page has an &quot;Add to Google Wallet&quot; button for your collector card and
        for each card you bought from us. Only when you tap it do we send Google what that pass
        shows:
      </p>
      <ul>
        <li>
          for the collector card: a picture of your card as it looks on the site (with its badges),
          your handle, your name (if you added one), collector number, level and club, the logo on
          your card if it has one, plus the link to your public vault if it&apos;s public;
        </li>
        <li>
          for a card: its name, numbering, photo, certificate code and the date you got it, with the
          link to its certificate.
        </li>
      </ul>
      <p>
        Never your email or what you paid. If you never tap the button, nothing is sent to Google.
      </p>
      <p>
        The picture of your collector card is drawn in your own browser and stored at a public
        address, so Google can fetch it for the pass. It shows only what&apos;s on your card. It is
        deleted when your card changes (the new picture replaces it) and when you delete your
        account.
      </p>
      <p>
        From then on the pass lives in your Google account and follows Google&apos;s own terms and
        privacy policy. Tapping the button again updates the same pass. To remove it, delete it from
        your Google Wallet. Deleting your account here doesn&apos;t remove passes you&apos;ve
        already saved there.
      </p>
      <p>
        To stop the button being abused, we keep a short log of when you asked for a pass and which
        kind. Entries older than a day are deleted automatically as new requests come in.
      </p>
      <p>The legal basis is taking the steps you ask for.</p>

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

      <h3>&quot;View in 3D&quot;</h3>
      <p>
        &quot;View in 3D&quot; shows the card&apos;s 3D model right on the page. It doesn&apos;t use
        anything about you. If you tap &quot;Try on your desk&quot;, your phone&apos;s camera is
        used by your phone&apos;s own AR viewer to place the card on your desk. Nothing from the
        camera is sent to us.
      </p>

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
          Your club is part of your account profile. We use it to show its cards first when
          you&apos;re signed in. You can change or remove it in your account.
        </li>
        <li>
          If you build a bundle, the list of cards is kept in your browser (local storage) until you
          send it or remove them. It&apos;s only sent to us when you ask for the bundle. Signing out
          clears it. To do that, your browser also remembers which account the bundle belongs to,
          and forgets it when you sign out.
        </li>
        <li>
          When you send any of our forms, your browser notes the time (local storage) so the same
          form can&apos;t be fired twice in a row. It never leaves your device.
        </li>
        <li>
          If you vote in the Pull of the week, your browser keeps a random code and the entry you
          voted for this week (local storage), so it can&apos;t vote twice and can show your vote.
        </li>
      </ul>

      <h2>Who else is involved</h2>
      <ul>
        <li>
          <strong>Supabase</strong> — our database and file storage. Contact messages, offers,
          bundle and find/sell requests, alert sign-ups, accounts and sign-in, collector cards,
          purchase records and packing videos, appraisal and Pull of the week entries and their
          photos (private until approved; approved photos in public storage), votes and break
          reservations, cards from your own collection and their photos, the photos you send with
          &quot;Sell to us&quot;, the view and click records, and the card photos live there.
        </li>
        <li>
          <strong>Lovable Cloud</strong> — hosts and serves the website.
        </li>
        <li>
          <strong>Cloudflare</strong> — the network and security layer in front of both, which sets
          the cookie above.
        </li>
        <li>
          <strong>Google</strong> — only if you add a pass to Google Wallet or use &quot;Try on your
          desk&quot; on Android. Google receives that pass&apos;s details and keeps the pass in your
          Google account, under its own{" "}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
            privacy policy
          </a>
          , and, if you use &quot;Try on your desk&quot; on Android, Google&apos;s AR viewer may
          load the card&apos;s 3D model.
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
        requests and alert sign-ups you sent, and your account, collector card, purchase records,
        packing videos, appraisals and Pull of the week entries, the log of passes you asked for,
        and the cards from your own collection — email <a href={`mailto:${email}`}>{email}</a> from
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
