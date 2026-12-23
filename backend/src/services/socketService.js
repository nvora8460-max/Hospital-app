let ioInstance = null;

function initSocket(httpServer, clientUrl) {
  const { Server } = require('socket.io');
  ioInstance = new Server(httpServer, {
    cors: {
      origin: clientUrl || '*',
      methods: ['GET', 'POST'],
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('doctor:subscribe', ({ doctorId, date }) => {
      if (doctorId && date) {
        socket.join(`slots:${doctorId}:${date}`);
      }
    });

    socket.on('doctor:unsubscribe', ({ doctorId, date }) => {
      if (doctorId && date) {
        socket.leave(`slots:${doctorId}:${date}`);
      }
    });
  });

  return ioInstance;
}

function emitSlotUpdate(doctorId, date) {
  if (!ioInstance || !doctorId || !date) return;
  ioInstance.to(`slots:${doctorId}:${date}`).emit('slots:updated', {
    doctorId: String(doctorId),
    date,
    updatedAt: new Date().toISOString(),
  });
}

module.exports = {
  initSocket,
  emitSlotUpdate,
};

