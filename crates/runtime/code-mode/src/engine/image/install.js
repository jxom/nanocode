const { stringify, normalizeImage, normalizeAudio, generatedImageItems } = createValueHelpers()
let definitions, emit
function install(g) {
    g.copy = copy
    g.toolSchema = name => {
        if (typeof name !== 'string' || !name) throw 'toolSchema expects a non-empty tool name'
        const tool = definitions.find(t => t.name === name || t.tool_name === name)
        if (!tool) return undefined
        return JSON.parse(JSON.stringify({inputSchema: tool.input_schema ?? null, outputSchema: tool.output_schema ?? null}))
    }
    const content = item => emit('C' + JSON.stringify(item))
    g.audio = value => content(normalizeAudio(value))
    g.generatedImage = value => generatedImageItems(value).forEach(content)
    let pending
    const show = (item, detail) => {
        const path = typeof item === 'string' ? item : item?.path ?? item?.image_url
        if (typeof path === 'string' && path && !item?.file_id && !/^[a-z][\w+.-]*:/i.test(path)) {
            const reader = definitions.find(tool => tool.image_reader)
            if (reader) {
                const result = g.tools[reader.name]({ [reader.image_reader]: path })
                pending = Promise.all([pending, result]).then(([, response]) => {
                    const images = response.content ?? response
                    for (const value of Array.isArray(images) ? images : [images]) {
                        content(normalizeImage(value, detail ?? item.detail))
                    }
                })
                return
            }
        }
        content(normalizeImage(item, detail))
    }
    const image = (value, detail) => {
        const items = value?.content ?? value
        if (!Array.isArray(items)) return show(items, detail)
        if (!items.length) throw 'image expects at least one image item in an array'
        for (const item of items.flat(Infinity)) show(item, detail)
    }
    const text = value => emit('T' + stringify(value))
    g.notify = value => {
        const message = stringify(value)
        if (!message.trim()) throw 'notify expects non-empty text'
        emit('N' + message)
    }
    return { image, text, images: () => pending }
}
