import axios from 'axios';

// Microsserviço de redefinição de senha (outletparty-senha-service).
// Local: roda na porta 8081. Atrás do Nginx: mesma origem do backend (/api/senha/).
// Defina VITE_SENHA_API_URL no .env do front para trocar (ex.: http://localhost).
const senhaApi = axios.create({
  baseURL: import.meta.env.VITE_SENHA_API_URL || 'http://localhost:8081',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

const erro = (error) => {
  const message = error.response?.data?.message || 'Não foi possível conectar ao serviço de senha';
  const e = new Error(message);
  e.status = error.response?.status;
  return e;
};

export const senhaService = {
  async solicitarCodigo(email) {
    try {
      const { data } = await senhaApi.post('/api/senha/esqueci', { email });
      return data;
    } catch (error) { throw erro(error); }
  },

  async validarCodigo(email, codigo) {
    try {
      const { data } = await senhaApi.post('/api/senha/validar-codigo', { email, codigo });
      return data;
    } catch (error) { throw erro(error); }
  },

  async redefinir(email, codigo, novaSenha) {
    try {
      const { data } = await senhaApi.post('/api/senha/redefinir', { email, codigo, novaSenha });
      return data;
    } catch (error) { throw erro(error); }
  },
};
