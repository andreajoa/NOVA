"use client";
export default function SaleLinks({ id, act, busy, currency, connected }) {
  return (
    <details className="my-4">
      <summary className="cursor-pointer">Atribuição de vendas</summary>
      <p>Identificador do anúncio para o atendimento e a loja</p>
      <code>{id}</code>
      <h3>FlowNexa</h3>
      <p>
        Registre apenas pedidos pagos fechados na conversa. Reutilize o mesmo ID
        usado na integração para evitar duplicação.
      </p>
      <form
        method="post"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          if (
            !confirm(
              "Confirmar venda de " +
                currency +
                " " +
                f.get("amount") +
                "? Pode influenciar a gestão do orçamento.",
            )
          )
            return;
          if (
            await act("recordSale", {
              id,
              event: f.get("event"),
              amount: Number(f.get("amount")),
            })
          )
            form.reset();
        }}
      >
        <label>
          ID único do pedido
          <input
            required
            name="event"
            pattern="[A-Za-z0-9_\-]+"
            maxLength={100}
          />
        </label>
        <label>
          Valor pago em {currency}
          <input
            required
            type="number"
            name="amount"
            min=".01"
            step=".01"
            max="100000000"
          />
        </label>
        <button disabled={busy}>Registrar venda paga</button>
      </form>
      <h3>NovaMail</h3>
      <p>
        Cadastre este endereço para o evento order.created na NovaMail. Vincule
        o ID da campanha de e-mail que recupera vendas deste anúncio. Use apenas
        uma campanha exclusiva por anúncio.
      </p>
      <code>
        https://www.novvideos.online/api/webhooks/nova-orders?campaign={id}
      </code>
      <form
        method="post"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            secret = form.querySelector("input[type=password]");
          const key = secret.value;
          secret.value = "";
          await act("mailLink", {
            id,
            broadcast: form.elements.broadcast.value,
            key,
          });
        }}
      >
        <label>
          ID da campanha na NovaMail
          <input required name="broadcast" />
        </label>
        <label>
          Segredo do webhook NovaMail
          <input
            type="password"
            autoComplete="new-password"
            placeholder="whsec_…"
            required
          />
        </label>
        <button disabled={busy}>
          {connected ? "Atualizar vínculo" : "Vincular campanha"}
        </button>
        {connected && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act("unlinkMail", { id })}
          >
            Remover vínculo
          </button>
        )}
      </form>
    </details>
  );
}
