import crypto from 'crypto';

const SIMULATED_DATANODES = [
  { id: 'datanode-01', rack: '/rack-a', host: 'dn01.hdfs.sim.local' },
  { id: 'datanode-02', rack: '/rack-a', host: 'dn02.hdfs.sim.local' },
  { id: 'datanode-03', rack: '/rack-b', host: 'dn03.hdfs.sim.local' },
  { id: 'datanode-04', rack: '/rack-b', host: 'dn04.hdfs.sim.local' },
];

/**
 * Simulates HDFS block splitting and 3x replication across virtual DataNodes.
 * Clearly marked as an HDFS workflow simulation.
 */
export function simulateHdfsStorage({
  datasetId,
  fileName,
  recordCount,
  sizeBytes,
  recordsPerBlock = 25,
  replicationFactor = 3,
}) {
  const safeName = (fileName || 'dataset.csv')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .toLowerCase();
  const hdfsPath = `/user/hadoop/social_media/datasets/${datasetId.slice(0, 8)}_${safeName}`;

  const blockCount = Math.max(1, Math.ceil(Math.max(1, recordCount) / recordsPerBlock));
  const avgBlockBytes = Math.max(512, Math.ceil(Math.max(512, sizeBytes) / blockCount));

  const blocks = [];
  const logs = [];
  const now = new Date().toISOString();

  for (let i = 0; i < blockCount; i++) {
    const startRecord = i * recordsPerBlock + 1;
    const endRecord = Math.min(recordCount, (i + 1) * recordsPerBlock);
    const blockId = `blk_${1000 + i}_${crypto.randomBytes(3).toString('hex')}`;

    const replicas = [];
    for (let r = 0; r < replicationFactor; r++) {
      const node = SIMULATED_DATANODES[(i + r) % SIMULATED_DATANODES.length];
      replicas.push({
        nodeId: node.id,
        rack: node.rack,
        host: node.host,
        status: 'Replicated',
      });
    }

    const checksum = crypto
      .createHash('md5')
      .update(`${datasetId}:${blockId}:${startRecord}-${endRecord}`)
      .digest('hex')
      .slice(0, 12);

    blocks.push({
      blockId,
      index: i + 1,
      sizeBytes: avgBlockBytes,
      recordRange: `${startRecord}-${Math.max(startRecord, endRecord)}`,
      checksum: `CRC32C-${checksum}`,
      replicationFactor,
      replicationStatus: 'Healthy (3/3)',
      replicas,
    });

    logs.push({
      action: 'BLOCK_ALLOCATED',
      hdfsPath,
      blockId,
      node: replicas.map((r) => r.nodeId).join(', '),
      status: 'Completed',
      details: `Allocated simulated HDFS block #${i + 1} (${avgBlockBytes} bytes) with ${replicationFactor}x replication.`,
      createdAt: now,
    });
  }

  return {
    isSimulation: true,
    simulationLabel: 'HDFS Workflow Simulation (Local/Cloud Emulator)',
    hdfsPath,
    blockCount,
    replicationFactor,
    totalSizeBytes: sizeBytes,
    blocks,
    logs,
  };
}
