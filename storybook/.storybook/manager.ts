import {addons} from 'storybook/manager-api';
import {create} from 'storybook/theming/create';

addons.setConfig({
    // The picture, the values and the code fit beside the controls
    layout: {panelPosition: 'right'},
    theme: create({
        base: 'light',
        brandTitle: 'flatten-js 2.0',
        brandUrl: 'https://github.com/alexbol99/flatten-js'
    })
});
