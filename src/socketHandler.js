const mongoose = require('mongoose');
const Contact = require('./models/Contact');

// Socket.io connection and editing status handler.
// Editing events go only to the room of the contact's owner, never to every connected user.
const roomFor = (ownerId) => `user:${ownerId}`;

module.exports = function initSocket(io, app) {
  // expose io to controllers if needed
  app.locals.io = io;

  const editingContacts = {};

  const findAccessibleOwner = async (user, contactId) => {
    if (typeof contactId !== 'string' || !mongoose.isValidObjectId(contactId)) return null;
    const contact = await Contact.findById(contactId).select('owner').lean();
    if (!contact) return null;
    const ownerId = String(contact.owner);
    if (user.role !== 'admin' && ownerId !== String(user.id)) return null;
    return ownerId;
  };

  io.on('connection', (socket) => {
    socket.join(roomFor(socket.user.id));

    socket.on('startEditing', async (payload) => {
      try {
        const contactId = payload && payload.contactId;
        const ownerId = await findAccessibleOwner(socket.user, contactId);
        if (!ownerId) return;
        const username = socket.user.username;
        editingContacts[contactId] = { socketId: socket.id, username, ownerId };
        io.to(roomFor(ownerId)).emit('editingStatusChanged', { contactId, isEditing: true, username });
      } catch (err) {
        console.error('startEditing failed:', err.message);
      }
    });

    socket.on('stopEditing', (payload) => {
      const contactId = payload && payload.contactId;
      const editor = editingContacts[contactId];
      // Only the socket that holds the lock may release it.
      if (!editor || editor.socketId !== socket.id) return;
      delete editingContacts[contactId];
      io.to(roomFor(editor.ownerId)).emit('editingStatusChanged', {
        contactId,
        isEditing: false,
        username: editor.username,
      });
    });

    socket.on('disconnect', () => {
      for (const [contactId, editor] of Object.entries(editingContacts)) {
        if (editor.socketId === socket.id) {
          delete editingContacts[contactId];
          io.to(roomFor(editor.ownerId)).emit('editingStatusChanged', {
            contactId,
            isEditing: false,
            username: editor.username,
          });
        }
      }
    });
  });

  // return internal state for optional inspection or testing
  return { editingContacts };
};
