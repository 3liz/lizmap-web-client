import { expect } from 'chai';
import { existsSync, readFileSync } from 'fs';

const dict = {
    'tree.button.removeCache.confirmation': "Remove server's cache for this layer?",
    'tree.button.removeCache.success': 'The cache for the layer %s has been successfully emptied.',
    'tree.button.removeCache.error': 'The cache for the layer %s could not be emptied.',
};

const layerCacheModulePath = './assets/src/modules/LayerCache.js';

function fakeEvent() {
    return {
        defaultPrevented: false,
        preventDefault() {
            this.defaultPrevented = true;
        },
    };
}

function readTreeviewSource() {
    return readFileSync('./assets/src/components/Treeview.js', 'utf8');
}

function readRemoveCacheMethod(source) {
    const match = source.match(/_removeCache\([^)]*\) \{[\s\S]*?\n    \}/);
    expect(match, 'Treeview._removeCache is missing').to.not.equal(null);
    return match[0];
}

describe('Layer cache from the map', function () {
    it('does not follow the admin cache link after confirmation', function () {
        const source = readTreeviewSource();
        const method = readRemoveCacheMethod(source);
        const followsAdminLink = /if \(!\s*confirm\(/.test(method)
            && /event\.preventDefault\(\)/.test(method)
            && !/clearLayerCacheFromMap/.test(method)
            && !/\bfetch\s*\(/.test(method);

        expect(source).to.include('_createRemoveCacheLink');
        expect(followsAdminLink, 'clearing a layer cache from the map still follows the admin cache link').to.equal(false);
        expect(method).to.match(/clearLayerCacheFromMap|event\.preventDefault\(\)/);
    });

    it('cancels navigation for both layer and group cache icons', function () {
        const source = readTreeviewSource();
        expect(source).to.include('this._removeCache(event, layer.name)');
        expect(source).to.include('this._removeCache(event, group.name)');
        expect(source).to.include('clearLayerCacheFromMap');
    });
});

describe('Layer cache helper', function () {
    let buildRemoveLayerCacheUrl;
    let clearLayerCacheFromMap;

    before(async function () {
        if (!existsSync(layerCacheModulePath)) {
            this.skip();
        }
        const layerCache = await import('assets/src/modules/LayerCache.js');
        buildRemoveLayerCacheUrl = layerCache.buildRemoveLayerCacheUrl;
        clearLayerCacheFromMap = layerCache.clearLayerCacheFromMap;
    });

    it('builds a cache URL for names with spaces and non-English letters', function () {
        const url = buildRemoveLayerCacheUrl(
            '/admin/remove-layer-cache',
            { repository: 'demo repo', project: 'café' },
            'route 66'
        );
        const parsed = new URL(url, 'http://localhost');
        expect(parsed.searchParams.get('repository')).to.equal('demo repo');
        expect(parsed.searchParams.get('project')).to.equal('café');
        expect(parsed.searchParams.get('layer')).to.equal('route 66');
    });

    it('keeps an empty layer name in the cache URL', function () {
        const url = buildRemoveLayerCacheUrl(
            '/admin/remove-layer-cache',
            { repository: 'demo', project: 'map' },
            ''
        );
        const parsed = new URL(url, 'http://localhost');
        expect(parsed.searchParams.get('layer')).to.equal('');
    });

    it('returns no URL when the cache endpoint is missing', function () {
        expect(buildRemoveLayerCacheUrl(undefined, { repository: 'demo' }, 'roads')).to.equal(undefined);
    });

    it('clears the cache without leaving the map', async function () {
        const event = fakeEvent();
        const fetched = [];
        const messages = [];

        const cleared = await clearLayerCacheFromMap({
            event: event,
            url: '/admin/remove-layer-cache?repository=demo&project=map&layer=roads',
            layerName: 'roads',
            confirmFn: () => true,
            fetchFn: async (url, options) => {
                fetched.push({ url: url, options: options });
                return { ok: true };
            },
            addMessage: (message, type) => {
                messages.push({ message: message, type: type });
            },
            dict: dict,
        });

        expect(event.defaultPrevented).to.equal(true);
        expect(cleared).to.equal(true);
        expect(fetched).to.have.lengthOf(1);
        expect(fetched[0].url).to.equal('/admin/remove-layer-cache?repository=demo&project=map&layer=roads');
        expect(fetched[0].options.credentials).to.equal('same-origin');
        expect(messages).to.deep.equal([{
            message: 'The cache for the layer roads has been successfully emptied.',
            type: 'success',
        }]);
    });

    it('does not request the cache when the confirmation is cancelled', async function () {
        const event = fakeEvent();
        let fetchCount = 0;

        const cleared = await clearLayerCacheFromMap({
            event: event,
            url: '/admin/remove-layer-cache?layer=roads',
            layerName: 'roads',
            confirmFn: () => false,
            fetchFn: async () => {
                fetchCount += 1;
                return { ok: true };
            },
            addMessage: () => {},
            dict: dict,
        });

        expect(event.defaultPrevented).to.equal(true);
        expect(cleared).to.equal(false);
        expect(fetchCount).to.equal(0);
    });

    it('shows an error and stays on the map when the cache request fails', async function () {
        const event = fakeEvent();
        const messages = [];

        const cleared = await clearLayerCacheFromMap({
            event: event,
            url: '/admin/remove-layer-cache?layer=roads',
            layerName: 'roads',
            confirmFn: () => true,
            fetchFn: async () => ({ ok: false }),
            addMessage: (message, type) => {
                messages.push({ message: message, type: type });
            },
            dict: dict,
        });

        expect(event.defaultPrevented).to.equal(true);
        expect(cleared).to.equal(false);
        expect(messages).to.deep.equal([{
            message: 'The cache for the layer roads could not be emptied.',
            type: 'error',
        }]);
    });
});
