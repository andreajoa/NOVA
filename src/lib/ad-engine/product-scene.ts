export const kinds = ["product", "can", "fashion"] as const;
export type Kind = (typeof kinds)[number];
export function kindFor(title: string): Kind {
  if (
    /\b(luma lime|lata|latinha|canned|soda can|energy drink can|beer can)\b/i.test(
      title,
    )
  )
    return "can";
  if (
    /\b(vestido|jaqueta|calça|saia|camiseta|camisa|blusa|bermuda|moletom|casaco|dress|shirt|jacket|skirt|sweater|hoodie|jeans|pants|blazer|coat|leggings|shorts|gown|jumpsuit)\b/i.test(
      title,
    )
  )
    return "fashion";
  return "product";
}
export const scenes = {
  can: "Terraço ensolarado. Uma pessoa pega a lata gelada, abre o lacre e serve a bebida em um copo com gelo.",
  fashion:
    "Na saída de um café, uma pessoa veste a peça e atravessa a praça ao vento.",
  product:
    "Em luz natural, uma pessoa demonstra o uso do produto e mostra o resultado de perto.",
};
export const actions = {
  can: "Mão pega a lata gelada → lacre abre → bebida cai no copo → lata ao lado do copo.",
  fashion:
    "Detalhe da costura → corpo inteiro em movimento → tecido em câmera lenta → plano aberto.",
  product:
    "Produto em contexto → pessoa demonstra o uso → detalhe da ação → resultado.",
};
export const creditsPerSecond = 24;
