const express = require('express');
const cors = require('cors');
const pool = require('./banco');
const {
  notificarNovoPaciente,
  notificarPacienteAtualizado,
  notificarPacienteExcluido,
} = require('./telegram');

const app = express();
const PORT = process.env.PORT || 3000;

const COLUNAS = 'id, nome, email, nascimento, cep, logradouro, cidade, uf';

app.use(cors());
app.use(express.json());

function idValido(id) {
  return Number.isInteger(id) && id > 0;
}

function dadosValidos({ nome, email, nascimento }) {
  return (
    typeof nome === 'string' &&
    nome.trim() !== '' &&
    typeof email === 'string' &&
    email.trim() !== '' &&
    typeof nascimento === 'string' &&
    nascimento.trim() !== ''
  );
}

function textoOuNulo(valor) {
  const texto = String(valor ?? '').trim();
  return texto === '' ? null : texto;
}

function lerEndereco(corpo) {
  const cep = textoOuNulo(corpo.cep);
  const uf = textoOuNulo(corpo.uf);

  return {
    cep: cep === null ? null : cep.replace(/\D/g, ''),
    logradouro: textoOuNulo(corpo.logradouro),
    cidade: textoOuNulo(corpo.cidade),
    uf: uf === null ? null : uf.toUpperCase(),
  };
}

function enderecoValido({ cep, uf }) {
  const cepOk = cep === null || /^\d{8}$/.test(cep);
  const ufOk = uf === null || /^[A-Z]{2}$/.test(uf);
  return cepOk && ufOk;
}

function tratarErro(res, erro) {
  console.error(erro);

  if (erro && erro.code === '23505') {
    return res.status(409).json({ erro: 'E-mail já cadastrado' });
  }

  if (erro && erro.code === '22007') {
    return res.status(400).json({ erro: 'Data de nascimento inválida' });
  }

  if (erro && erro.code === '22001') {
    return res.status(400).json({ erro: 'Um dos campos de endereço excedeu o tamanho permitido' });
  }

  return res.status(500).json({ erro: 'Erro interno no servidor' });
}

// READ — GET /pacientes
app.get('/pacientes', async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT ${COLUNAS} FROM pacientes ORDER BY id ASC`
    );
    res.json(resultado.rows);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// CREATE — POST /pacientes
app.post('/pacientes', async (req, res) => {
  if (!dadosValidos(req.body)) {
    return res.status(400).json({ erro: 'Nome, e-mail e nascimento são obrigatórios' });
  }

  const nome = req.body.nome.trim();
  const email = req.body.email.trim();
  const nascimento = req.body.nascimento.trim();
  const endereco = lerEndereco(req.body);

  if (!enderecoValido(endereco)) {
    return res.status(400).json({ erro: 'CEP deve ter 8 dígitos e UF deve ter 2 letras' });
  }

  try {
    const resultado = await pool.query(
      `INSERT INTO pacientes (nome, email, nascimento, cep, logradouro, cidade, uf)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUNAS}`,
      [nome, email, nascimento, endereco.cep, endereco.logradouro, endereco.cidade, endereco.uf]
    );

    const pacienteCriado = resultado.rows[0];
    await notificarNovoPaciente(pacienteCriado);

    res.status(201).json(pacienteCriado);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// UPDATE — PUT /pacientes/:id
app.put('/pacientes/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    return res.status(400).json({ erro: 'ID inválido' });
  }

  if (!dadosValidos(req.body)) {
    return res.status(400).json({ erro: 'Nome, e-mail e nascimento são obrigatórios' });
  }

  const nome = req.body.nome.trim();
  const email = req.body.email.trim();
  const nascimento = req.body.nascimento.trim();
  const endereco = lerEndereco(req.body);

  if (!enderecoValido(endereco)) {
    return res.status(400).json({ erro: 'CEP deve ter 8 dígitos e UF deve ter 2 letras' });
  }

  try {
    const resultado = await pool.query(
      `UPDATE pacientes
          SET nome = $1,
              email = $2,
              nascimento = $3,
              cep = $4,
              logradouro = $5,
              cidade = $6,
              uf = $7
        WHERE id = $8
        RETURNING ${COLUNAS}`,
      [nome, email, nascimento, endereco.cep, endereco.logradouro, endereco.cidade, endereco.uf, id]
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }

    const pacienteAtualizado = resultado.rows[0];
    await notificarPacienteAtualizado(pacienteAtualizado);

    res.json(pacienteAtualizado);
  } catch (erro) {
    tratarErro(res, erro);
  }
});

// DELETE — DELETE /pacientes/:id
app.delete('/pacientes/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    return res.status(400).json({ erro: 'ID inválido' });
  }

  try {
    const resultado = await pool.query(
      'DELETE FROM pacientes WHERE id = $1 RETURNING id',
      [id]
    );

    if (resultado.rowCount === 0) {
      return res.status(404).json({ erro: 'Paciente não encontrado' });
    }

    await notificarPacienteExcluido(id);

    res.status(204).send();
  } catch (erro) {
    tratarErro(res, erro);
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});