import type {Preview} from '@storybook/html-vite';
import '../src/stage.css';

const preview: Preview = {
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        controls: {expanded: false}
    }
};

export default preview;
