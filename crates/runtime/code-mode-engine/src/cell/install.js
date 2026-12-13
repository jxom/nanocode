((g, emit) => {
    const stringify = value => {
        if (value !== null && typeof value === 'object') {
            try { return JSON.stringify(value) ?? String(value) } catch {}
        }
        return String(value)
    }
    g.text = value => emit('T' + stringify(value))
    g.notify = value => {
        const message = stringify(value)
        if (!message.trim()) throw 'notify expects non-empty text'
        emit('N' + message)
    }
})(globalThis, globalThis.text);
