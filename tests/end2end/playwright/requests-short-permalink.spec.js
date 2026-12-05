// @ts-check
import { test, expect } from '@playwright/test';
import { expect as responseExpect } from './fixtures/expect-response.js';

test.describe('Read short link permalink @requests @read', () => {
    test('Read short link permalink', async({ request }) => {
        let params = new URLSearchParams({
            o:'g',
            id:'18cpdxABubeZ',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);
        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('repository', 'testsrepository');
        expect(body).toHaveProperty('project', 'short_link_permalink');
        expect(body).toHaveProperty('plink');
        expect(body.plink).toHaveProperty('bbox', ["3.772082","43.547726","3.997095","43.652970"]);
        expect(body.plink).toHaveProperty('layers', ["single_wms_lines","single_wms_baselayer"]);
        expect(body.plink).toHaveProperty('opacities', [1, 1]);
        expect(body.plink).toHaveProperty('styles', ["default", "default"]);
        expect(body.plink).toHaveProperty('symbology', ['','']);
    })

    test('Error: missing operation parameter', async({ request }) => {
        let params = new URLSearchParams({
            id:'18cpdxABubeZ',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);
        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    })

    test('Error: missing repository parameter', async({ request }) => {
        let params = new URLSearchParams({
            o:'g',
            id:'18cpdxABubeZ',
            project: 'short_link_permalink'
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);
        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    })

    test('Error: missing project parameter', async({ request }) => {
        let params = new URLSearchParams({
            o:'g',
            id:'18cpdxABubeZ',
            repository: 'testsrepository'
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    })

    test('Error: missing id parameter', async({ request }) => {
        let params = new URLSearchParams({
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);
        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    })

    test('Error: invalid repository parameter', async({ request }) => {
        let params = new URLSearchParams({
            o:'g',
            id:'18cpdxABubeZ',
            repository: 'testsrepositoryXXX',
            project: 'short_link_permalink'
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    })


    test('Error: invalid project parameter', async({ request }) => {
        let params = new URLSearchParams({
            o:'g',
            id:'18cpdxABubeZ',
            repository: 'testsrepository',
            project: 'short_link_permalinkXXX'
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);

        expect(response.status()).toBe(500);
        expect(response.statusText()).toBe('Internal jelix error');
    })

    test('Error: permalink not found', async({ request }) => {
        let params = new URLSearchParams({
            o:'g',
            id:'XXXXXXXXXX',
            repository: 'testsrepository',
            project: 'short_link_permalink'
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url);

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['The permalink does not exist']);
    })
})

test.describe('Add short link permalink @requests @write', () => {

    test('Add short link permalink', async({ request }) => {
        // Add a short link permalink
        let params = new URLSearchParams({
            o:'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('permalink', '7ZqbMKgf8BHE');
    });

    /*test('to remove', async ({request}) => {
        let params = new URLSearchParams({
            o:'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.772082","43.547726","3.997095","43.652970"],
                    layers:["single_wms_lines","single_wms_baselayer"],
                    styles:["default","default"],
                    opacities:[1,1],
                    symbology: ['','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('permalink', '7ZqbMKgf8BHE');
    })*/

    test('Add short link permalink, only bbox', async({ request }) => {
        // Add a short link permalink
        let params = new URLSearchParams({
            o:'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:[],
                    styles:[],
                    opacities:[],
                    symbology:[]
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('permalink', 'odWd3JBHQFde');
    });

    test('Error: missing operation parameter', async({ request }) => {
        let params = new URLSearchParams({
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology:['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: missing repository parameter', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: missing project parameter', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: invalid repository', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepositoryXXX',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: invalid project', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalinkXXX',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        expect(response.status()).toBe(500);
        expect(response.statusText()).toBe('Internal jelix error');
    });

    test('Error: missing bounding box parameter', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Invalid bounding box']);
    });

    test('Error: invalid bounding box parameter', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:["classified","default","default"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Invalid bounding box']);
    });

    test('Error: missing style/opacities parameter when layers parameter is passed', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: opacities/styles parameter leght not equal to layers parameter length', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:[''],
                    opacities:[1,1,1],
                    symbology: ['','','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: malformed symbology parameter, no keys', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:['default','deafult','default'],
                    opacities:[1,1,1],
                    symbology: [{},'','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Error: malformed symbology parameter, invalid keys', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:['default','deafult','default'],
                    opacities:[1,1,1],
                    symbology: [{LEGEND_ON:"single_wms_points:1,3"},'','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });

    test('Insert permalink with correct symbology parameter, invalid keys', async({ request }) => {
        let params = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        let url = `/index.php/lizmap/permalink?${params}`;
        let response = await request.post(url, {
            data: {
                permalink: {
                    bbox:["3.764613","43.570735","3.989626","43.675979"],
                    layers:["single_wms_points","single_wms_lines","single_wms_baselayer"],
                    styles:['default','deafult','default'],
                    opacities:[1,1,1],
                    symbology: [{LEGEND_ON:"single_wms_points:1,3", LEGEND_OFF:"single_wms_points:0,2"},'','']
                }
            }
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('permalink', 'lPLl5gwgpEZW');
    });
});

test.describe('Short link permalink base layer @requests @write', () => {

    // Regression: the selected base layer must survive the add/get round trip.
    // The controller sanitizes the payload against a fixed key whitelist and
    // `baselayer` used to be missing from it, so the base layer was silently
    // dropped on save and a short link permalink never restored it.
    test('Base layer is stored and returned', async({ request }) => {
        const addParams = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        const addResponse = await request.post(`/index.php/lizmap/permalink?${addParams}`, {
            data: {
                permalink: {
                    bbox: ["3.764613", "43.570735", "3.989626", "43.675979"],
                    layers: ["single_wms_points", "single_wms_lines", "single_wms_baselayer"],
                    styles: ["classified", "default", "default"],
                    opacities: [1, 1, 1],
                    symbology: ['', '', ''],
                    baselayer: "osm-mapnik",
                },
            },
        });

        responseExpect(addResponse).toBeJson();
        const addBody = await addResponse.json();
        expect(addBody).toHaveProperty('permalink');
        const id = addBody.permalink;
        expect(typeof id).toBe('string');

        // Read it back: the base layer must have been persisted
        const getParams = new URLSearchParams({
            o: 'g',
            id,
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        const getResponse = await request.post(`/index.php/lizmap/permalink?${getParams}`);
        responseExpect(getResponse).toBeJson();
        const getBody = await getResponse.json();
        expect(getBody).toHaveProperty('plink');
        expect(getBody.plink).toHaveProperty('baselayer', 'osm-mapnik');
    });

    // A permalink may carry only a base layer (no visible overlay layer, hence
    // no layers/styles/opacities/symbology): it must be accepted and returned.
    test('Base layer only permalink (no overlay layer)', async({ request }) => {
        const addParams = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        const addResponse = await request.post(`/index.php/lizmap/permalink?${addParams}`, {
            data: {
                permalink: {
                    bbox: ["3.764613", "43.570735", "3.989626", "43.675979"],
                    baselayer: "osm-mapnik",
                },
            },
        });

        responseExpect(addResponse).toBeJson();
        const addBody = await addResponse.json();
        expect(addBody).toHaveProperty('permalink');
        const id = addBody.permalink;

        const getParams = new URLSearchParams({
            o: 'g',
            id,
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        const getResponse = await request.post(`/index.php/lizmap/permalink?${getParams}`);
        responseExpect(getResponse).toBeJson();
        const getBody = await getResponse.json();
        expect(getBody).toHaveProperty('plink');
        expect(getBody.plink).toHaveProperty('baselayer', 'osm-mapnik');
        expect(getBody.plink).toHaveProperty('bbox');
        expect(getBody.plink).not.toHaveProperty('layers');
    });

    test('Error: invalid base layer parameter type', async({ request }) => {
        const addParams = new URLSearchParams({
            o: 'add',
            repository: 'testsrepository',
            project: 'short_link_permalink',
        });

        const response = await request.post(`/index.php/lizmap/permalink?${addParams}`, {
            data: {
                permalink: {
                    bbox: ["3.764613", "43.570735", "3.989626", "43.675979"],
                    baselayer: ["not", "a", "string"],
                },
            },
        });

        responseExpect(response).toBeJson();
        const body = await response.json();
        expect(body).toHaveProperty('error', ['Wrong parameters given']);
    });
});
