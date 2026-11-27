const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

function formatarEnderecoTelegram(paciente) {
  const partes = [];
  if (paciente.logradouro) partes.push(paciente.logradouro);
  if (paciente.cidade && paciente.uf) {
    partes.push(`${paciente.cidade}/${paciente.uf}`);
  } else if (paciente.cidade) {
    partes.push(paciente.cidade);
  } else if (paciente.uf) {
    partes.push(paciente.uf);
  }
  if (paciente.cep) partes.push(`CEP ${paciente.cep}`);

  return partes.length > 0 ? partes.join(' - ') : 'Não informado';
}

async function enviarMensagemTelegram(texto) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.warn('Telegram não configurado: defina TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID.');
    return;
  }

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  try {
    const resposta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: texto,
      }),
    });

    if (!resposta.ok) {
      const corpoErro = await resposta.text().catch(() => '');
      console.error(`Falha ao enviar notificação ao Telegram (HTTP ${resposta.status}):`, corpoErro);
    }
  } catch (erro) {
    console.error('Erro de rede ao notificar o Telegram:', erro.message || erro);
  }
}

async function notificarNovoPaciente(paciente) {
  const texto = [
    'Novo paciente cadastrado!',
    `Nome: ${paciente.nome}`,
    `E-mail: ${paciente.email}`,
    `Nascimento: ${paciente.nascimento}`,
    `Endereço: ${formatarEnderecoTelegram(paciente)}`,
  ].join('\n');

  await enviarMensagemTelegram(texto);
}

async function notificarPacienteAtualizado(paciente) {
  const texto = [
    'Cadastro de paciente atualizado:',
    `ID: ${paciente.id}`,
    `Nome: ${paciente.nome}`,
    `E-mail: ${paciente.email}`,
    `Nascimento: ${paciente.nascimento}`,
    `Endereço: ${formatarEnderecoTelegram(paciente)}`,
  ].join('\n');

  await enviarMensagemTelegram(texto);
}

async function notificarPacienteExcluido(id) {
  const texto = [
    'Paciente removido do cadastro:',
    `ID: ${id}`,
  ].join('\n');

  await enviarMensagemTelegram(texto);
}

module.exports = {
  notificarNovoPaciente,
  notificarPacienteAtualizado,
  notificarPacienteExcluido,
};