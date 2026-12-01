const mobx = require("../../../src/v5/mobx.ts")

const { $mobx } = mobx

test("unobserved observables share one empty observers set", () => {
    const a = mobx.observable.box(1)
    const b = mobx.observable.box(2)
    const c = mobx.computed(() => a.get() + b.get())
    const shared = a.observers
    expect(shared.size).toBe(0)
    expect(b.observers).toBe(shared)
    expect(c.observers).toBe(shared)

    const dispose = mobx.autorun(() => c.get())
    expect(a.observers).not.toBe(shared)
    expect(b.observers).not.toBe(shared)
    expect(c.observers).not.toBe(shared)
    expect(a.observers.size).toBe(1)
    expect(c.observers.size).toBe(1)
    expect(shared.size).toBe(0)

    dispose()
    expect(a.observers).toBe(shared)
    expect(b.observers).toBe(shared)
    expect(c.observers).toBe(shared)
    expect(shared.size).toBe(0)
})

test("an observer from a second copy of MobX never lands in the shared set", () => {
    jest.resetModules()
    const other = require("../../../src/v5/mobx.ts")
    expect(other.autorun).not.toBe(mobx.autorun)
    const a = mobx.observable.box(1)
    const untouched = mobx.observable.box(1)
    const shared = untouched.observers
    const seen = []
    const dispose = other.autorun(() => seen.push(a.get()))
    a.set(2)
    expect(seen).toEqual([1, 2])
    expect(shared.size).toBe(0)
    expect(untouched.observers).toBe(shared)
    dispose()
    expect(shared.size).toBe(0)
})

test("an observable that is observed again after losing its observers still notifies", () => {
    const a = mobx.observable.box(1)
    const seen = []
    mobx.autorun(() => seen.push(a.get()))()
    const dispose = mobx.autorun(() => seen.push(a.get()))
    a.set(2)
    dispose()
    a.set(3)
    expect(seen).toEqual([1, 1, 2])
})

describe("debug names in a production build", () => {
    const env = process.env.NODE_ENV
    beforeEach(() => {
        process.env.NODE_ENV = "production"
    })
    afterEach(() => {
        process.env.NODE_ENV = env
    })

    test("are shared instead of built per observable", () => {
        class Message {}
        const first = mobx.observable({ text: "a", tags: ["x"], extra: { n: 1 } })
        const second = mobx.observable({ text: "b" })
        const model = mobx.extendObservable(new Message(), { text: "c" })
        const map = mobx.observable.map({ k: 1 })

        expect(first[$mobx].name).toBe("ObservableObject")
        expect(second[$mobx].name).toBe("ObservableObject")
        expect(first[$mobx].values.get("text").name).toBe("ObservableObject")
        expect(first.tags[$mobx].atom.name).toBe("ObservableObject")
        expect(first.extra[$mobx].values.get("n").name).toBe("ObservableObject")
        expect(model[$mobx].name).toBe("Message")
        expect(model[$mobx].values.get("text").name).toBe("Message")
        expect(map.name).toBe("ObservableMap")
        expect(map._data.get("k").name).toBe("ObservableMap")
        expect(mobx.observable.box(1).name).toBe("ObservableValue")
        expect(mobx.computed(() => 1).name).toBe("ComputedValue")
    })

    test("leave names that were given alone", () => {
        expect(mobx.observable.box(1, { name: "count" }).name).toBe("count")
        expect(mobx.observable({ a: 1 }, {}, { name: "settings" })[$mobx].name).toBe("settings")
    })
})
