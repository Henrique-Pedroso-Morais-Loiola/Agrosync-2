const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.static(path.join(__dirname, 'public')));

let lamportClock = 0;
const locks = new Map();

const products = [
  { id: 1, name: 'Morango Orgânico Sítio Verde', price: 12.5, stock: 15, target: 20, producer: 'Sítio Sol Nascente', category: 'frutas', image: 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=400' },
  { id: 2, name: 'Caixa de Tomate Grape (5kg)', price: 34.0, stock: 8, target: 10, producer: 'Cooperativa BioSul', category: 'legumes', image: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400' },
  { id: 3, name: 'Mel Puro Artesanal (1kg)', price: 42.0, stock: 12, target: 15, producer: 'Apis Nogueira', category: 'artesanal', image: 'https://images.unsplash.com/photo-1587049352847-4a222e784d38?w=400' },
  { id: 4, name: 'Queijo Canastra Artesanal', price: 58.0, stock: 5, target: 10, producer: 'Fazenda da Serra', category: 'artesanal', image: 'https://images.unsplash.com/photo-1452195100486-9cc805987862?w=400' },
  { id: 5, name: 'Cesta de Verduras Orgânicas', price: 25.0, stock: 10, target: 15, producer: 'Horta & Vida', category: 'verduras', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400' }
];

io.on('connection', (socket) => {
  console.log(`[SD Log] Novo dispositivo conectado: ${socket.id}`);

  socket.emit('init_state', { products, lamportClock });

  socket.on('request_purchase', ({ productId, quantity, clientTimestamp }) => {
    lamportClock = Math.max(lamportClock, clientTimestamp || 0) + 1;

    if (locks.get(productId)) {
      socket.emit('purchase_response', {
        success: false,
        message: 'Concorrência bloqueada: Recurso travado por outro dispositivo em milissegundos idênticos.',
        lamportClock
      });
      return;
    }

    locks.set(productId, true);
    const product = products.find(p => p.id === productId);

    if (product && product.stock >= quantity) {
      setTimeout(() => {
        product.stock -= quantity;
        locks.delete(productId);

        io.emit('stock_updated', {
          productId,
          newStock: product.stock,
          lamportClock,
          updatedBy: socket.id
        });

        socket.emit('purchase_response', {
          success: true,
          message: 'Reserva confirmada com sucesso no sistema distribuído!',
          lamportClock
        });
      }, 80);
    } else {
      locks.delete(productId);
      socket.emit('purchase_response', {
        success: false,
        message: 'Estoque insuficiente ou esgotado.',
        lamportClock
      });
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`[AgroSync] Servidor rodando na porta ${PORT}`);
});