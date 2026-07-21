// ===================== IMPORTAÇÕES DO FIREBASE (v12.16.0) =====================
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import { 
  getStorage, 
  ref, 
  uploadString, 
  getDownloadURL 
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-storage.js";

// ===================== CONFIGURAÇÃO =====================
const firebaseConfig = {
  apiKey: "AIzaSyByMW4JGdvFzI_DDf0r6ngi6PjM37tEIsI",
  authDomain: "projcadastrocliente.firebaseapp.com",
  projectId: "projcadastrocliente",
  storageBucket: "projcadastrocliente.firebasestorage.app",
  messagingSenderId: "973384807951",
  appId: "1:973384807951:web:6007f8ce6ce20d6df2957a"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const COLECAO_CLIENTES = "clientes";
const ITENS_POR_PAGINA = 5;
const FOTO_PLACEHOLDER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

// ===================== REFERÊNCIAS DOM =====================
const telaLogin = document.getElementById("tela-login");
const appPrincipal = document.getElementById("app-principal");
const formLogin = document.getElementById("form-login");
const inputLoginEmail = document.getElementById("login-email");
const inputLoginSenha = document.getElementById("login-senha");
const loginErro = document.getElementById("login-erro");
const btnEsqueciSenha = document.getElementById("btn-esqueci-senha");
const usuarioLogadoSpan = document.getElementById("usuario-logado");
const btnSair = document.getElementById("btn-sair");
const btnTema = document.getElementById("btn-tema");

const formCliente = document.getElementById("form-cliente");
const inputClienteId = document.getElementById("cliente-id");
const inputNome = document.getElementById("cliente-nome");
const selectStatus = document.getElementById("cliente-status");
const inputTipoDoc = document.getElementById("cliente-tipo-doc");
const inputDocumento = document.getElementById("cliente-documento");
const inputEmail = document.getElementById("cliente-email");
const inputCep = document.getElementById("cliente-cep");
const inputRua = document.getElementById("cliente-rua");
const inputBairro = document.getElementById("cliente-bairro");
const inputCidade = document.getElementById("cliente-cidade");
const inputUf = document.getElementById("cliente-uf");
const inputNumero = document.getElementById("cliente-numero");
const inputComplemento = document.getElementById("cliente-complemento");
const botoesDoc = document.querySelectorAll(".btn-doc");

const previewFoto = document.getElementById("preview-foto");
const videoWebcam = document.getElementById("video-webcam");
const canvasFoto = document.getElementById("canvas-foto");
const inputArquivoFoto = document.getElementById("input-arquivo-foto");
const btnAbrirCamera = document.getElementById("btn-abrir-camera");
const btnCapturarFoto = document.getElementById("btn-capturar-foto");

const btnCadastrar = document.getElementById("btn-cadastrar");
const btnAlterar = document.getElementById("btn-alterar");
const btnConsultar = document.getElementById("btn-consultar");
const btnDeletar = document.getElementById("btn-deletar");
const btnLimpar = document.getElementById("btn-limpar");
const corpoTabela = document.getElementById("corpo-tabela-clientes");

const filtroNome = document.getElementById("filtro-nome");
const filtroCidade = document.getElementById("filtro-cidade");
const filtroUf = document.getElementById("filtro-uf");
const btnImprimirGeral = document.getElementById("btn-imprimir-geral");
const btnImprimirCidade = document.getElementById("btn-imprimir-cidade");
const btnImprimirUf = document.getElementById("btn-imprimir-uf");
const btnExportarExcel = document.getElementById("btn-exportar-excel");
const areaImpressao = document.getElementById("area-impressao");

const btnPagAnterior = document.getElementById("btn-pag-anterior");
const btnPagProximo = document.getElementById("btn-pag-proximo");
const infoPaginacao = document.getElementById("info-paginacao");

let streamAtual = null;
let fotoBase64Atual = "";
let clientesCache = [];
let paginaAtual = 1;

// ===================== TEMA ESCURO =====================
btnTema.addEventListener("click", () => {
  document.body.classList.toggle("dark-theme");
});

// ===================== AUTENTICAÇÃO =====================
formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginErro.textContent = "";
  try {
    await signInWithEmailAndPassword(auth, inputLoginEmail.value.trim(), inputLoginSenha.value);
  } catch (erro) {
    loginErro.textContent = "E-mail ou senha inválidos.";
  }
});

btnEsqueciSenha.addEventListener("click", async () => {
  const email = inputLoginEmail.value.trim();
  if (!email) {
    Swal.fire("Atenção", "Preencha o campo de e-mail para redefinir a senha.", "warning");
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    Swal.fire("Sucesso", "E-mail de redefinição enviado!", "success");
  } catch (e) {
    Swal.fire("Erro", "Não foi possível enviar o e-mail de redefinição.", "error");
  }
});

btnSair.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, (user) => {
  if (user) {
    telaLogin.classList.add("oculto");
    appPrincipal.classList.remove("oculto");
    usuarioLogadoSpan.textContent = user.email;
    escutarClientes();
  } else {
    telaLogin.classList.remove("oculto");
    appPrincipal.classList.add("oculto");
  }
});

// ===================== VALIDAÇÃO REAL DE CPF =====================
function validarCPF(cpf) {
  cpf = cpf.replace(/[^\d]+/g, '');
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;
  let soma = 0, resto;
  for (let i = 1; i <= 9; i++) soma += parseInt(cpf.substring(i - 1, i)) * (11 - i);
  resto = (soma * 10) % 11;
  if ((resto === 10) || (resto === 11)) resto = 0;
  if (resto !== parseInt(cpf.substring(9, 10))) return false;
  soma = 0;
  for (let i = 1; i <= 10; i++) soma += parseInt(cpf.substring(i - 1, i)) * (12 - i);
  resto = (soma * 10) % 11;
  if ((resto === 10) || (resto === 11)) resto = 0;
  return resto === parseInt(cpf.substring(10, 11));
}

// ===================== MÁSCARAS =====================
botoesDoc.forEach((btn) => {
  btn.addEventListener("click", () => {
    botoesDoc.forEach((b) => b.classList.remove("ativo"));
    btn.classList.add("ativo");
    inputTipoDoc.value = btn.dataset.tipo;
    inputDocumento.value = "";
    inputDocumento.placeholder = `Digite o ${btn.dataset.tipo}`;
  });
});

inputDocumento.addEventListener("input", () => {
  let val = inputDocumento.value.replace(/\D/g, "");
  if (inputTipoDoc.value === "CPF") {
    val = val.slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  }
  inputDocumento.value = val;
});

inputCep.addEventListener("input", async () => {
  const cep = inputCep.value.replace(/\D/g, "").slice(0, 8);
  inputCep.value = cep.length > 5 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep;
  if (cep.length === 8) {
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (!data.erro) {
        inputRua.value = data.logradouro || "";
        inputBairro.value = data.bairro || "";
        inputCidade.value = data.localidade || "";
        inputUf.value = data.uf || "";
        inputNumero.focus();
      }
    } catch (e) { console.error(e); }
  }
});

// ===================== FOTO E WEBCAM =====================
inputArquivoFoto.addEventListener("change", (e) => {
  const arq = e.target.files[0];
  if (!arq) return;
  const leitor = new FileReader();
  leitor.onload = () => {
    fotoBase64Atual = leitor.result;
    previewFoto.src = fotoBase64Atual;
    pararCamera();
  };
  leitor.readAsDataURL(arq);
});

btnAbrirCamera.addEventListener("click", async () => {
  try {
    streamAtual = await navigator.mediaDevices.getUserMedia({ video: true });
    videoWebcam.srcObject = streamAtual;
    videoWebcam.classList.remove("oculto");
    previewFoto.classList.add("oculto");
    btnCapturarFoto.classList.remove("oculto");
  } catch (e) {
    Swal.fire("Erro", "Não foi possível acessar a câmera.", "error");
  }
});

btnCapturarFoto.addEventListener("click", () => {
  canvasFoto.width = videoWebcam.videoWidth;
  canvasFoto.height = videoWebcam.videoHeight;
  canvasFoto.getContext("2d").drawImage(videoWebcam, 0, 0);
  fotoBase64Atual = canvasFoto.toDataURL("image/jpeg", 0.8);
  previewFoto.src = fotoBase64Atual;
  previewFoto.classList.remove("oculto");
  pararCamera();
});

function pararCamera() {
  if (streamAtual) streamAtual.getTracks().forEach((t) => t.stop());
  videoWebcam.classList.add("oculto");
  btnCapturarFoto.classList.add("oculto");
}

// UPLOAD PARA FIREBASE STORAGE
async function uploadFotoStorage(idDoc, base64) {
  if (!base64 || !base64.startsWith("data:image")) return previewFoto.dataset.urlOriginal || "";
  const fotoRef = ref(storage, `clientes/${idDoc}.jpg`);
  await uploadString(fotoRef, base64, 'data_url');
  return await getDownloadURL(fotoRef);
}

// ===================== CRUD =====================
btnCadastrar.addEventListener("click", async () => {
  if (!validarFormulario()) return;
  try {
    Swal.showLoading();
    const novaRef = doc(collection(db, COLECAO_CLIENTES));
    const urlFoto = await uploadFotoStorage(novaRef.id, fotoBase64Atual);
    
    await setDoc(novaRef, { ...montarObjetoCliente(urlFoto), criadoEm: serverTimestamp() });
    Swal.fire("Sucesso", "Cliente cadastrado com sucesso!", "success");
    limparFormulario();
  } catch (e) {
    Swal.fire("Erro", "Erro ao cadastrar cliente.", "error");
  }
});

btnAlterar.addEventListener("click", async () => {
  const id = inputClienteId.value;
  if (!id || !validarFormulario()) return;
  try {
    Swal.showLoading();
    const urlFoto = await uploadFotoStorage(id, fotoBase64Atual);
    await updateDoc(doc(db, COLECAO_CLIENTES, id), montarObjetoCliente(urlFoto));
    Swal.fire("Sucesso", "Cliente alterado com sucesso!", "success");
    limparFormulario();
  } catch (e) {
    Swal.fire("Erro", "Erro ao alterar cliente.", "error");
  }
});

btnDeletar.addEventListener("click", async () => {
  const id = inputClienteId.value;
  if (!id) return;
  const res = await Swal.fire({ title: "Excluir?", text: "Esta ação é irreversível!", icon: "warning", showCancelButton: true });
  if (res.isConfirmed) {
    await deleteDoc(doc(db, COLECAO_CLIENTES, id));
    Swal.fire("Excluído!", "Cliente removido.", "success");
    limparFormulario();
  }
});

btnLimpar.addEventListener("click", limparFormulario);

function limparFormulario() {
  formCliente.reset();
  inputClienteId.value = "";
  previewFoto.src = FOTO_PLACEHOLDER;
  previewFoto.dataset.urlOriginal = "";
  fotoBase64Atual = "";
  btnAlterar.disabled = true;
  btnDeletar.disabled = true;
  pararCamera();
}

function montarObjetoCliente(urlFoto) {
  return {
    nome: inputNome.value.trim(),
    status: selectStatus.value,
    tipoDocumento: inputTipoDoc.value,
    documento: inputDocumento.value.trim(),
    email: inputEmail.value.trim(),
    cep: inputCep.value.trim(),
    rua: inputRua.value.trim(),
    bairro: inputBairro.value.trim(),
    cidade: inputCidade.value.trim(),
    uf: inputUf.value.trim().toUpperCase(),
    numero: inputNumero.value.trim(),
    complemento: inputComplemento.value.trim(),
    foto: urlFoto,
    atualizadoEm: serverTimestamp()
  };
}

function validarFormulario() {
  if (!inputNome.value.trim()) { Swal.fire("Atenção", "Informe o nome.", "warning"); return false; }
  if (inputTipoDoc.value === "CPF" && !validarCPF(inputDocumento.value)) {
    Swal.fire("Atenção", "CPF inválido!", "warning"); return false;
  }
  return true;
}

// ===================== LISTAGEM & PAGINAÇÃO =====================
function escutarClientes() {
  onSnapshot(collection(db, COLECAO_CLIENTES), (snapshot) => {
    clientesCache = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderizarTabela();
  });
}

function renderizarTabela() {
  const termo = filtroNome.value.trim().toLowerCase();
  const filtrados = clientesCache.filter((c) => (c.nome || "").toLowerCase().includes(termo));
  
  const totalPaginas = Math.ceil(filtrados.length / ITENS_POR_PAGINA) || 1;
  if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;

  const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const itensPagina = filtrados.slice(inicio, inicio + ITENS_POR_PAGINA);

  corpoTabela.innerHTML = "";
  itensPagina.forEach((c) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><img src="${c.foto || FOTO_PLACEHOLDER}" alt="Foto"></td>
      <td>${c.nome || ''}</td>
      <td>${c.tipoDocumento || ''}: ${c.documento || ''}</td>
      <td>${c.email || ''}</td>
      <td>${c.cidade || ''}/${c.uf || ''}</td>
      <td><span class="tag-status ${(c.status || 'Ativo').toLowerCase()}">${c.status || 'Ativo'}</span></td>
      <td>
        <button class="btn-tabela editar" data-id="${c.id}">Editar</button>
        <button class="btn-tabela excluir" data-id="${c.id}">Excluir</button>
      </td>
    `;
    corpoTabela.appendChild(tr);
  });

  corpoTabela.querySelectorAll(".editar").forEach((b) => b.addEventListener("click", () => carregarNoForm(b.dataset.id)));
  corpoTabela.querySelectorAll(".excluir").forEach((b) => b.addEventListener("click", () => {
    inputClienteId.value = b.dataset.id;
    btnDeletar.click();
  }));

  infoPaginacao.textContent = `Página ${paginaAtual} de ${totalPaginas}`;
  btnPagAnterior.disabled = paginaAtual === 1;
  btnPagProximo.disabled = paginaAtual === totalPaginas;
}

btnPagAnterior.addEventListener("click", () => { if (paginaAtual > 1) { paginaAtual--; renderizarTabela(); } });
btnPagProximo.addEventListener("click", () => { paginaAtual++; renderizarTabela(); });
filtroNome.addEventListener("input", () => { paginaAtual = 1; renderizarTabela(); });

function carregarNoForm(id) {
  const c = clientesCache.find((item) => item.id === id);
  if (!c) return;
  inputClienteId.value = c.id;
  inputNome.value = c.nome || "";
  selectStatus.value = c.status || "Ativo";
  inputTipoDoc.value = c.tipoDocumento || "CPF";
  inputDocumento.value = c.documento || "";
  inputEmail.value = c.email || "";
  inputCep.value = c.cep || "";
  inputRua.value = c.rua || "";
  inputBairro.value = c.bairro || "";
  inputCidade.value = c.cidade || "";
  inputUf.value = c.uf || "";
  inputNumero.value = c.numero || "";
  inputComplemento.value = c.complemento || "";
  
  previewFoto.src = c.foto || FOTO_PLACEHOLDER;
  previewFoto.dataset.urlOriginal = c.foto || "";
  fotoBase64Atual = "";
  btnAlterar.disabled = false;
  btnDeletar.disabled = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ===================== EXPORTAÇÃO EXCEL =====================
btnExportarExcel.addEventListener("click", () => {
  const dados = clientesCache.map((c) => ({
    Nome: c.nome,
    Status: c.status,
    Documento: `${c.tipoDocumento}: ${c.documento}`,
    Email: c.email,
    Cidade: c.cidade,
    UF: c.uf
  }));
  const ws = XLSX.utils.json_to_sheet(dados);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Clientes");
  XLSX.writeFile(wb, "Relatorio_Clientes.xlsx");
});

// ===================== IMPRESSÃO =====================
function montarLinhasRelatorio(lista) {
  return lista.map((c) => `
    <tr>
      <td><img src="${c.foto || FOTO_PLACEHOLDER}" class="foto-relatorio" alt="Foto"></td>
      <td>${c.nome || ''}</td>
      <td>${c.tipoDocumento || ''}: ${c.documento || ''}</td>
      <td>${c.email || ''}</td>
      <td>${c.rua || ''}, ${c.numero || ''}</td>
      <td>${c.cidade || ''}</td>
      <td>${c.uf || ''}</td>
    </tr>
  `).join("");
}

function dispararImpressao(titulo, lista) {
  areaImpressao.innerHTML = `
    <h1>${titulo}</h1>
    <p>Data: ${new Date().toLocaleString('pt-BR')}</p>
    <table>
      <thead><tr><th>Foto</th><th>Nome</th><th>Documento</th><th>E-mail</th><th>Endereço</th><th>Cidade</th><th>UF</th></tr></thead>
      <tbody>${montarLinhasRelatorio(lista)}</tbody>
    </table>
  `;
  window.print();
}

btnImprimirGeral.addEventListener("click", () => dispararImpressao("Relatório Geral", clientesCache));
btnImprimirCidade.addEventListener("click", () => {
  const cid = filtroCidade.value.trim().toLowerCase();
  dispararImpressao(`Relatório Cidade: ${filtroCidade.value}`, clientesCache.filter((c) => (c.cidade || "").toLowerCase() === cid));
});
btnImprimirUf.addEventListener("click", () => {
  const uf = filtroUf.value.trim().toUpperCase();
  dispararImpressao(`Relatório Estado: ${uf}`, clientesCache.filter((c) => (c.uf || "").toUpperCase() === uf));
});