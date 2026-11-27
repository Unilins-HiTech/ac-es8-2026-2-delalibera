const URL_API = 'https://ac-es8-2026-2-delalibera.onrender.com/pacientes';
const URL_VIACEP = 'https://viacep.com.br/ws';

const formulario = document.getElementById('form-paciente');
const campoId = document.getElementById('id');
const campoNome = document.getElementById('nome');
const campoEmail = document.getElementById('email');
const campoNascimento = document.getElementById('nascimento');
const campoCep = document.getElementById('cep');
const campoLogradouro = document.getElementById('logradouro');
const campoCidade = document.getElementById('cidade');
const campoUf = document.getElementById('uf');
const cepAjuda = document.getElementById('cep-ajuda');
const botaoSalvar = document.getElementById('btn-salvar');
const botaoCancelar = document.getElementById('btn-cancelar');
const tabelaPacientes = document.getElementById('tabela-pacientes');
const mensagem = document.getElementById('mensagem');

function mostrarMensagem(texto, tipo = 'danger') {
  mensagem.textContent = texto;
  mensagem.className = `alert alert-${tipo}`;
}

function esconderMensagem() {
  mensagem.textContent = '';
  mensagem.className = 'alert d-none';
}

function formatarData(valorData) {
  if (!valorData) return '';
  const parteData = String(valorData).slice(0, 10);
  const [ano, mes, dia] = parteData.split('-');
  if (!ano || !mes || !dia) return parteData;
  return `${dia}/${mes}/${ano}`;
}

function formatarCidadeUf(paciente) {
  if (!paciente.cidade) {
    return '—';
  }
  return paciente.uf ? `${paciente.cidade}/${paciente.uf}` : paciente.cidade;
}

function criarCelula(texto) {
  const td = document.createElement('td');
  td.textContent = texto;
  return td;
}

function limparFormulario() {
  campoId.value = '';
  formulario.reset();
  cepAjuda.textContent = '';
  botaoSalvar.textContent = 'Salvar';
  botaoCancelar.classList.add('d-none');
}

function iniciarEdicao(paciente) {
  esconderMensagem();
  campoId.value = paciente.id;
  campoNome.value = paciente.nome ?? '';
  campoEmail.value = paciente.email ?? '';
  campoNascimento.value = paciente.nascimento ? String(paciente.nascimento).slice(0, 10) : '';
  campoCep.value = paciente.cep ?? '';
  campoLogradouro.value = paciente.logradouro ?? '';
  campoCidade.value = paciente.cidade ?? '';
  campoUf.value = paciente.uf ?? '';
  cepAjuda.textContent = '';
  botaoSalvar.textContent = 'Atualizar';
  botaoCancelar.classList.remove('d-none');
  campoNome.focus();
}

async function buscarEndereco(cep) {
  cepAjuda.textContent = 'Buscando endereço...';

  try {
    const resposta = await fetch(`${URL_VIACEP}/${cep}/json/`);

    if (!resposta.ok) {
      throw new Error(`Erro HTTP: ${resposta.status}`);
    }

    const dados = await resposta.json();

    if (dados.erro) {
      cepAjuda.textContent = 'CEP não encontrado. Preencha o endereço manualmente.';
      return;
    }

    campoLogradouro.value = dados.logradouro || '';
    campoCidade.value = dados.localidade || '';
    campoUf.value = dados.uf || '';
    cepAjuda.textContent = 'Endereço preenchido automaticamente.';
  } catch (erro) {
    console.error(erro);
    cepAjuda.textContent = 'Não foi possível consultar o CEP agora. Preencha manualmente.';
  }
}

campoCep.addEventListener('input', () => {
  campoCep.value = campoCep.value.replace(/\D/g, '').slice(0, 8);

  if (campoCep.value.length === 8) {
    buscarEndereco(campoCep.value);
  } else {
    cepAjuda.textContent = '';
  }
});

async function excluirPaciente(id) {
  esconderMensagem();

  try {
    const resposta = await fetch(`${URL_API}/${id}`, {
      method: 'DELETE',
    });

    if (!resposta.ok) {
      const erroDados = await resposta.json().catch(() => ({}));
      throw new Error(erroDados.erro || 'Erro ao excluir paciente');
    }

    mostrarMensagem('Paciente excluído com sucesso.', 'success');
    await listarPacientes();
  } catch (erro) {
    mostrarMensagem(erro.message);
  }
}

function renderizarTabela(pacientes) {
  tabelaPacientes.innerHTML = '';

  for (const paciente of pacientes) {
    const linha = document.createElement('tr');

    linha.appendChild(criarCelula(paciente.nome));
    linha.appendChild(criarCelula(paciente.email));
    linha.appendChild(criarCelula(formatarData(paciente.nascimento)));
    linha.appendChild(criarCelula(formatarCidadeUf(paciente)));

    const tdAcoes = document.createElement('td');
    tdAcoes.className = 'd-flex gap-2';

    const btnEditar = document.createElement('button');
    btnEditar.type = 'button';
    btnEditar.className = 'btn btn-sm btn-warning';
    btnEditar.textContent = 'Editar';
    btnEditar.addEventListener('click', () => iniciarEdicao(paciente));

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn btn-sm btn-danger';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', () => excluirPaciente(paciente.id));

    tdAcoes.appendChild(btnEditar);
    tdAcoes.appendChild(btnExcluir);
    linha.appendChild(tdAcoes);

    tabelaPacientes.appendChild(linha);
  }
}

async function listarPacientes() {
  try {
    const resposta = await fetch(URL_API);

    if (!resposta.ok) {
      const erroDados = await resposta.json().catch(() => ({}));
      throw new Error(erroDados.erro || 'Erro ao carregar pacientes');
    }

    const pacientes = await resposta.json();
    renderizarTabela(pacientes);
  } catch (erro) {
    mostrarMensagem(erro.message);
  }
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem();

  const dados = {
    nome: campoNome.value,
    email: campoEmail.value,
    nascimento: campoNascimento.value,
    cep: campoCep.value,
    logradouro: campoLogradouro.value,
    cidade: campoCidade.value,
    uf: campoUf.value,
  };

  const id = campoId.value;
  const url = id ? `${URL_API}/${id}` : URL_API;
  const metodo = id ? 'PUT' : 'POST';

  try {
    const resposta = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados),
    });

    const corpoResposta = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
      throw new Error(corpoResposta.erro || 'Erro ao salvar paciente');
    }

    mostrarMensagem(
      id ? 'Paciente atualizado com sucesso.' : 'Paciente salvo com sucesso.',
      'success'
    );
    limparFormulario();
    await listarPacientes();
  } catch (erro) {
    mostrarMensagem(erro.message);
  }
});

botaoCancelar.addEventListener('click', limparFormulario);

listarPacientes();