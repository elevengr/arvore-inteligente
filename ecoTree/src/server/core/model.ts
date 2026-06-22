import * as tf from '@tensorflow/tfjs';

const layerInput = tf.input({ shape: [10, 3] });

const lstm = tf.layers.lstm({
    units: 16,
    returnSequences: false,
    dropout: 0.2,
    recurrentDropout: 0.2
}).apply(layerInput) as tf.SymbolicTensor;

const outputValues = tf.layers.dense({
    units: 3,
    activation: 'linear',
    name: 'outputValues'
}).apply(lstm) as tf.SymbolicTensor;

const model = tf.model({
    inputs: layerInput,
    outputs: outputValues
});

model.compile({
    optimizer: tf.train.adam(0.003),
    loss: 'meanSquaredError',
    metrics: ['mae']
});

export default model;
