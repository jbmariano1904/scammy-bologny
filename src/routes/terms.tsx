import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage } from "@/components/LegalPage";
import { siteSettingsQueryOptions } from "@/lib/siteSettings";

/*
 * Antes de publicar: confirmar com um contabilista ou advogado qual é a entidade de RAL
 * (resolução alternativa de litígios de consumo) competente e preenchê-la em
 * Admin → Site content → Legal. Até lá o campo fica vazio e a página não nomeia nenhuma —
 * nunca inventar uma. O mesmo vale para o nome legal, NIF e morada, partilhados com /privacy.
 */
export const Route = createFileRoute("/terms")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(siteSettingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Terms | Scammy Collectors" },
      {
        name: "description",
        content:
          "How the Scammy Collectors catalogue works: purchases on Vinted, pricing, accuracy, and your rights as a consumer.",
      },
      { property: "og:title", content: "Terms | Scammy Collectors" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  const { data: settings } = useSuspenseQuery(siteSettingsQueryOptions());
  const legal = settings.legal;
  const email = settings.contact.email;

  const missing = [
    !legal.legal_name && "legal name",
    !legal.nif && "NIF",
    !legal.address && "address",
    !legal.ral_entity && "RAL entity",
  ].filter((x): x is string => Boolean(x));

  return (
    <LegalPage
      eyebrow="Terms"
      title="The rules of the house"
      updated="30 September 2026"
      missing={missing}
    >
      <h2>What this site is</h2>
      <p>
        Scammy Collectors is an independent collector and seller's catalogue. Cards are described
        and photographed here; purchases happen on Vinted, and Vinted's own terms and buyer
        protection apply to the transaction itself.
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

      <h2>Accuracy</h2>
      <p>
        We describe and photograph each card to the best of our ability. Colours may vary slightly
        by screen. If we get something wrong, tell us at <a href={`mailto:${email}`}>{email}</a> and
        we'll make it right.
      </p>

      <h2>Pricing</h2>
      <p>
        Prices shown here are a guide and may not always match Vinted at the exact moment you check;
        the Vinted listing is what applies to a purchase.
      </p>

      <h2>Intellectual property</h2>
      <p>
        Team crests, league logos, player likenesses, and card designs belong to their respective
        owners (leagues, manufacturers, players). We are not affiliated with or endorsed by any of
        them. Our own text, photography and design on this site are ours.
      </p>

      <h2>No accounts, no liability for third-party sites</h2>
      <p>
        This site has no customer accounts. Links to Vinted, Instagram and the shops we mention (see
        the <Link to="/about">About</Link> page) lead to sites we don't control; their own terms
        apply once you're there.
      </p>

      <h2>Age</h2>
      <p>
        This site is intended for adults. If you're a minor, please browse with a parent or
        guardian, particularly before any purchase.
      </p>

      <h2>Governing law</h2>
      <p>These terms are governed by Portuguese law.</p>

      <h2>Online dispute resolution</h2>
      <p>
        As a consumer in the EU/Portugal, you can use the{" "}
        <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer">
          Livro de Reclamações Eletrónico
        </a>{" "}
        and the RAL (resolução alternativa de litígios de consumo) system.
        {legal.ral_entity && (
          <> The competent alternative dispute resolution entity is {legal.ral_entity}.</>
        )}
      </p>

      <h2>Changes</h2>
      <p>These terms may change; the date at the top will move when they do.</p>
    </LegalPage>
  );
}
