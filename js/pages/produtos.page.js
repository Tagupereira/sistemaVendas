import { ProdutoAPI } from '../api/produtos.api.js';
import { iniciarCarrinho, carregarCarrinho, atualizarCarrinhoUI, adicionarCarrinho} from '../services/carrinho.service.js';
import { go } from '../routes/routes.js';
import { indicator } from "../services/indicator.service.js";
import { paymentAPI } from '../api/payments.api.js';
import { auth } from '../guards/auth.guard.js';
import { toast } from '../components/toast.component.js';
import { menu } from "../components/menu.component.js";
import { categoriaAPI } from '../api/categorias.api.js';

const thema = JSON.parse(localStorage.getItem("tema"));
document.getElementById("temaTopo").setAttribute("fill", thema.hex);
document.querySelector('meta[name="theme-color"]').setAttribute("content", thema.hex);
document.getElementById('finalizarPedido').classList.add(`${thema.tailwind}`);
document.getElementById('finalizarPedido').classList.add(`${thema.text}`);
document.getElementById('btnMenu').classList.add(`${thema.text}`)
document.getElementById('tituloPage').classList.add(`${thema.text}`)

// document.getElementById("back").addEventListener("click",()=>{
//   localStorage.removeItem('usuario');
//   go("login");
// })

let produtos = [];

const SEM_CATEGORIA = '__sem__';

let categorias = [];

let categoriaAtiva = sessionStorage.getItem('categoriaAtiva') || null;

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const user = JSON.parse(localStorage.getItem('usuario'));

document.getElementById('bemvindo').textContent=`Olá ${user.user.toUpperCase()}`

async function carregarProdutos() {

  const container = document.getElementById('listaProdutos');

  container.innerHTML = '<div class="w-[100%] h-[100px] flex text-center justify-center items-center text-slate-500 ">Carregando Lista...</div>';

  const response = await ProdutoAPI.listar();
  
  
  if(!response.success){
    
    container.innerHTML = '<div class="w-[100%] h-[100px] flex text-center justify-center items-center text-slate-500 ">Erro ao carregar...</div>';
    return
  }

  produtos = response.produtos.filter(p=> String(p.status).toLowerCase() === 'ativo');
    
  //renderizarProdutos(produtos)
  await prepararCategorias();
}

function renderizarProdutos(produtos) {
 
  const container = document.getElementById('listaProdutos');

  if(produtos.length === 0){
    
    container.innerHTML = '<div class="w-[100%] h-[100px] flex text-center justify-center items-center text-slate-500 ">Nenhum produto encontrado.</div>';
    return
  }
  
  container.innerHTML = '';
  container.innerHTML = `
    <button id="adicAvulso" class="${thema.tailwind} ${thema.text} w-full rounded-xl p-3">
      + Item Avulso 
    </button>`

  produtos.forEach(produto => {

    const nome = produto.nome.toUpperCase()

    container.innerHTML += `
      <div class="bg-white rounded-3xl shadow p-4 flex flex-column justify-between items-center">
        <div class="w-[75%]">
          <h3 class="font-bold text-base text-gray-800">
            ${nome}
          </h3>

          <p class="text-xs text-gray-500 ">
            ${produto.descricao.toUpperCase()}
          </p>
          <p class="text-xs text-gray-500 mt-0.5 truncate">
            Estoque: ${produto.estoque}
          </p>
          <span class="flex items-baseline mt-1 font-bold text-lg text-gray-800">
            R$ ${produto.preco.toFixed(2)}
          </span>
        </div>
        <div>
        <button data-id="${produto.id}" class="adicionar w-16 h-16 ${thema.tailwind} ${thema.text} font-bold rounded-full flex items-center justify-center transition-colors duration-300">
          <span class="material-symbols-outlined">add_shopping_cart</span>
        </button>
        </div>
      </div>
    `;

  });

  const adicionarItem = document.querySelectorAll('.adicionar');
    
  adicionarItem.forEach(btn => {

    btn.addEventListener("click", () => {
      //const itemId = Number(btn.dataset.id);
      const itemId = btn.dataset.id;
      const itemCart = produtos.find(produto => String(produto.id) === String(itemId));

      if (!itemCart) {
        toast("Produto não encontrado", "error");
        return;
      }
      modalObs(itemCart);      

    });
  });

  document.getElementById("adicAvulso").onclick=() =>{
    abrirAvulso()
  }
  
}

function modalObs(item){

  document.getElementById("obsProduto").value = "";

  const modalObs = document.getElementById("modalObs");
  modalObs.classList.remove("hidden");
  
  const confirmarObs = document.getElementById("confirmarObs");
  const cancelarObs = document.getElementById("cancelarObs");

  confirmarObs.onclick=()=>{

    const inputObs = document.getElementById("obsProduto").value.trim();
       
    item.idCarrinho = crypto.randomUUID();  
    item.observacao = inputObs;
    
    modalObs.classList.add("hidden");

    adicionarCarrinho(item);

    toast(`item ${item.nome} adicionado`, "success");

  }

  cancelarObs.onclick=()=>{
    
    modalObs.classList.add("hidden");

    toast("item cancelado", "info");

  }

}

const btnFinalizarPedido = document.getElementById("finalizarPedido");
btnFinalizarPedido.addEventListener("click", ()=>{

    go("pagamentos");
})

function normalizar(texto) {
  return texto
  ?.toString()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
}

// document.getElementById('pesquisa').addEventListener('input', (e) => {
  
//   const termo = normalizar(e.target.value);;
  
//   const filtrados = produtos.filter(produto => {
    
//     return (
//       normalizar(produto.nome).includes(termo) ||
//       normalizar(produto.descricao).includes(termo) ||
//       String(produto.id).includes(termo) ||
//       String(produto.id_categoria).includes(termo) ||
//       normalizar(produto.tipo_de_venda).includes(termo)
//     );
    
//   });
  
//   renderizarProdutos(filtrados);
  
// });


document.getElementById('pesquisa').addEventListener('input', aplicarFiltros);

document.getElementById('filtroCategorias').addEventListener('click', (e) => {

  const botao = e.target.closest('.chip-categoria');

  if (!botao) {
    return;
  }

  categoriaAtiva = botao.dataset.categoria || null;

  if (categoriaAtiva) {
    sessionStorage.setItem('categoriaAtiva', categoriaAtiva);
  } else {
    sessionStorage.removeItem('categoriaAtiva');
  }

  renderizarCategorias();

  aplicarFiltros();

});

async function prepararCategorias() {

  try {

    const resposta = await categoriaAPI.listarCategorias();

    categorias = (resposta && resposta.lista) || [];

  } catch (e) {

    console.error(e);

    categorias = [];

  }

  renderizarCategorias();

  aplicarFiltros();

}

function renderizarCategorias() {

  const barra = document.getElementById('filtroCategorias');

  const idsCategorias = categorias.map(c => String(c.id));

  // só entram categorias que têm produto ativo
  const usadas = categorias.filter(c =>
    produtos.some(p => String(p.id_categoria) === String(c.id))
  );

  const haSemCategoria = produtos.some(p => !idsCategorias.includes(String(p.id_categoria)));

  // nenhuma categoria em uso: a barra não aparece
  if (usadas.length === 0) {

    categoriaAtiva = null;

    barra.classList.add('hidden');

    return;

  }

  const botoes = [
    { id: null, nome: 'Todos' },
    ...usadas.map(c => ({ id: String(c.id), nome: c.categorias }))
  ];

  if (haSemCategoria) {
    botoes.push({ id: SEM_CATEGORIA, nome: 'Sem categoria' });
  }

  if (categoriaAtiva && !botoes.some(b => b.id === categoriaAtiva)) {
    categoriaAtiva = null;
  }

  barra.classList.remove('hidden');

  barra.innerHTML = botoes.map(b => {

    const ativo = categoriaAtiva === b.id;

    const estilo = ativo
      ? `${thema.tailwind} ${thema.text} border-transparent`
      : 'bg-white text-slate-900 border-slate-300';

    return `
      <button class="chip-categoria shrink-0 h-10 px-4 rounded-full text-sm font-bold border ${estilo}"
              data-categoria="${esc(b.id ?? '')}">
        ${esc(b.nome)}
      </button>
    `;

  }).join('');

}

function aplicarFiltros() {

  const termo = normalizar(document.getElementById('pesquisa').value);

  const idsCategorias = categorias.map(c => String(c.id));

  const filtrados = produtos.filter(produto => {

    const categoriaDoProduto = idsCategorias.includes(String(produto.id_categoria))
      ? String(produto.id_categoria)
      : SEM_CATEGORIA;

    const naCategoria = !categoriaAtiva || categoriaAtiva === categoriaDoProduto;

    const naBusca = !termo || (
      normalizar(produto.nome).includes(termo) ||
      normalizar(produto.descricao).includes(termo) ||
      String(produto.id).includes(termo) ||
      normalizar(produto.tipo_de_venda).includes(termo)
    );

    return naCategoria && naBusca;

  });

  renderizarProdutos(filtrados);

}

async function listarPagamentos(){
  const tipos = {}
  const response = await paymentAPI.listarTipos();

  tipos.payments = response.tipos;

  localStorage.setItem("payments", JSON.stringify(tipos));
  
}

function abrirAvulso(){
  document.getElementById('modalAvulso').classList.remove('hidden');
}

const valorInput = document.getElementById("valorAvulso")
  
  valorInput.addEventListener('input', ()=>{
    let valor = valorInput.value.replace(/\D/g,'');
    
    valor = Number(valor) / 100;

    valorInput.value = valor.toLocaleString('pt-BR',{
    
      style:'currency',
      currency:'BRL'

    });
  });

document.getElementById('confirmarAvulso').onclick=()=>{

  const nome = document.getElementById('nomeAvulso').value.trim();

  const valor = Number(document.getElementById('valorAvulso').value.replace('R$','').replace(/\./g,'').replace(',','.').trim());

  if(!nome || !valor){
    document.getElementById('modalAvulso').classList.add('hidden');
    return;

  }

  adicionarCarrinho({id:crypto.randomUUID(), idCarrinho:'AVULSO-'+ crypto.randomUUID(), 
    nome,

    preco:valor,

    quantidade:1,

    avulso:true,

    observação:''

  });

  document.getElementById('nomeAvulso').value='';

  document.getElementById('valorAvulso').value='';

  document.getElementById('modalAvulso').classList.add('hidden');

};

const btn = document.getElementById('btnMenu');
btn.addEventListener('click',abrirMenu);

function abrirMenu() {
  menu.open();
  
}

function init(){

  auth();
  indicator();
  carregarProdutos();
  carregarCarrinho();
  iniciarCarrinho();
  atualizarCarrinhoUI();
  listarPagamentos();
  menu.createMenu();
 
};

setInterval(() => {

  indicator();   

}, 10000);

init();